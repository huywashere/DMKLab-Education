package com.example.learning.ai.service;

import com.example.learning.ai.config.AiProperties;
import com.example.learning.ai.dto.AiChatDto;
import com.example.learning.ai.entity.ChatMessage;
import com.example.learning.ai.entity.ChatSession;
import com.example.learning.ai.exception.AiQuotaExceededException;
import com.example.learning.ai.knowledge.KnowledgeDocument;
import com.example.learning.ai.knowledge.KnowledgeRetriever;
import com.example.learning.ai.llm.OpenAiClient;
import com.example.learning.ai.llm.OpenAiClient.Message;
import com.example.learning.ai.repository.ChatMessageRepository;
import com.example.learning.ai.repository.ChatSessionRepository;
import com.example.learning.ai.usage.AiUsageService;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Gia sư AI: kiểm hạn mức → che thông tin cá nhân → tìm tài liệu trong đúng chủ đề (RAG)
 * → hỏi OpenAI (gpt-4o-mini) → nếu không được thì dùng bộ máy viết sẵn.
 * Phần gọi OpenAI nằm ngoài transaction để không giữ kết nối DB trong lúc chờ mạng.
 */
@Slf4j
@Service
public class AiService {

    public static final String ENGINE_OPENAI = "OPENAI";
    public static final String ENGINE_FALLBACK = "FALLBACK";

    private final ChatSessionRepository sessionRepository;
    private final ChatMessageRepository messageRepository;
    private final LessonRepository lessonRepository;
    private final KnowledgeRetriever retriever;
    private final OpenAiClient openAiClient;
    private final AiUsageService usageService;
    private final AiProperties aiProperties;
    private final RuleBasedTutor ruleBasedTutor;
    private final TransactionTemplate tx;

    @Value("${app.ai.openai.student-daily-quota:30}")
    private int dailyQuota = 30;

    /** Múi giờ tính "một ngày" của hạn mức (mặc định giờ Việt Nam, reset lúc 0h). */
    @Value("${app.ai.quota-timezone:Asia/Ho_Chi_Minh}")
    private String quotaTimezone = "Asia/Ho_Chi_Minh";

    /** Có thể thay trong test. */
    Clock clock = Clock.systemUTC();

    private static final String MASK = "[đã ẩn]";
    // Số di động VN: +84/0 + đầu số 3,5,7,8,9 + 8 chữ số, không dính vào dãy số dài hơn
    private static final Pattern PHONE_PATTERN = Pattern.compile("(?<![0-9])(\\+84|0)[35789][0-9]{8}(?![0-9])");
    // CCCD 12 số (bắt đầu bằng mã tỉnh 0xx), hoặc dãy 9-12 số đi kèm từ khóa CMND/CCCD.
    // Không bắt mọi dãy số dài để tránh báo nhầm với số trong đề toán.
    private static final Pattern CCCD_PATTERN = Pattern.compile("(?<![0-9])0[0-9]{11}(?![0-9])");
    private static final Pattern ID_WITH_KEYWORD_PATTERN = Pattern.compile(
            "(?iu)((?:cccd|cmnd|căn cước|chứng minh)[^0-9]{0,20})[0-9]{9,12}(?![0-9])");
    private static final Pattern EMAIL_PATTERN = Pattern.compile("[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}");
    private static final Pattern INJECTION_PATTERN = Pattern.compile("(?i)(ignore previous instructions|bỏ qua hướng dẫn|bỏ qua quy tắc|jailbreak|DAN mode|system prompt|hack hệ thống|đưa luôn đáp án không cần giải thích|bypass filter)");

    public AiService(ChatSessionRepository sessionRepository, ChatMessageRepository messageRepository,
                     LessonRepository lessonRepository, KnowledgeRetriever retriever, OpenAiClient openAiClient,
                     AiUsageService usageService, AiProperties aiProperties, RuleBasedTutor ruleBasedTutor,
                     PlatformTransactionManager transactionManager) {
        this.sessionRepository = sessionRepository;
        this.messageRepository = messageRepository;
        this.lessonRepository = lessonRepository;
        this.retriever = retriever;
        this.openAiClient = openAiClient;
        this.usageService = usageService;
        this.aiProperties = aiProperties;
        this.ruleBasedTutor = ruleBasedTutor;
        this.tx = new TransactionTemplate(transactionManager);
    }

    private record Prepared(UUID sessionId, long usedToday, List<Message> history) {
    }

    public AiChatDto.ChatResponse processLearningChat(UUID userId, AiChatDto.ChatRequest req) {
        String originalMessage = req.getMessage() != null ? req.getMessage().trim() : "";
        String safetyWarning = detectPiiAndHarmfulContent(originalMessage);
        // Không lưu và không gửi thông tin cá nhân ra ngoài: thay bằng nhãn đã ẩn.
        String message = maskPii(originalMessage);
        String studentAnswer = req.getStudentAnswer() != null ? maskPii(req.getStudentAnswer().trim()) : null;

        // Bước 1 (transaction ngắn): khóa theo user, kiểm hạn mức, lấy phiên + lịch sử, lưu tin của học sinh.
        Prepared p = tx.execute(status -> {
            // Khóa theo user để hai request đồng thời không cùng lọt qua bước đếm.
            sessionRepository.acquireUserChatLock("ai-chat:" + userId);
            ZoneId zone = ZoneId.of(quotaTimezone);
            ZonedDateTime now = ZonedDateTime.now(clock.withZone(zone));
            ZonedDateTime startOfDay = now.toLocalDate().atStartOfDay(zone);
            long usedToday = messageRepository.countUserMessagesSince(userId, startOfDay.toInstant());
            if (usedToday >= dailyQuota) {
                long retryAfter = Math.max(1, Duration.between(now, startOfDay.plusDays(1)).getSeconds());
                throw new AiQuotaExceededException(dailyQuota, retryAfter);
            }
            ChatSession session;
            if (req.getSessionId() != null) {
                // Chỉ dùng phiên LEARNING của chính người gọi
                session = sessionRepository.findByIdAndUserIdAndSessionType(req.getSessionId(), userId, "LEARNING")
                        .orElseGet(() -> createSession(userId, "LEARNING", req.getContextLessonTitle()));
            } else {
                session = sessionRepository.findFirstByUserIdAndSessionTypeOrderByCreatedAtDesc(userId, "LEARNING")
                        .orElseGet(() -> createSession(userId, "LEARNING", req.getContextLessonTitle()));
            }
            List<Message> history = loadHistory(session.getId());
            messageRepository.save(ChatMessage.builder()
                    .sessionId(session.getId()).senderRole("USER").content(message).tokensUsed(0).build());
            return new Prepared(session.getId(), usedToday, history);
        });

        String mode = req.getMode() != null ? req.getMode().toUpperCase() : "SOCRATIC";

        // Bước 2: xác định chủ đề (ưu tiên bài học thật trong DB).
        Lesson lesson = null;
        if (req.getLessonId() != null) {
            lesson = lessonRepository.findWithSubjectAndGradeById(req.getLessonId()).orElse(null);
        }
        int gradeLevel = req.getGradeLevel() != null ? req.getGradeLevel()
                : lesson != null ? lesson.getSubject().getGrade().getDisplayOrder() : 5;
        TutorPromptBuilder.TopicContext topic = lesson != null
                ? new TutorPromptBuilder.TopicContext(lesson.getTitle(), lesson.getDescription(), lesson.getSubject().getName(), gradeLevel)
                : new TutorPromptBuilder.TopicContext(req.getContextLessonTitle(), null, req.getContextSubject(), gradeLevel);
        KnowledgeRetriever.Scope scope = new KnowledgeRetriever.Scope(
                lesson != null ? lesson.getId() : null,
                lesson != null ? lesson.getSubject().getId() : null,
                gradeLevel);

        // Bước 3: tìm tài liệu liên quan trong đúng chủ đề.
        String searchText = message + (topic.lessonTitle() != null ? " " + topic.lessonTitle() : "")
                + (studentAnswer != null ? " " + studentAnswer : "");
        List<KnowledgeRetriever.RetrievedChunk> sources = safeRetrieve(searchText, scope, userId);

        // Bước 4: hỏi OpenAI, không được thì dùng bộ máy viết sẵn.
        TutorOutput output = null;
        String engine = ENGINE_FALLBACK;
        String model = null;
        int tokens = 0;
        if (canUseLlm()) {
            try {
                List<Message> messages = TutorPromptBuilder.buildTutorMessages(mode, topic, sources, p.history(), message, studentAnswer);
                OpenAiClient.ChatResult result = openAiClient.chat(messages, true);
                usageService.recordChat(userId, result.model(), result.promptTokens(), result.completionTokens());
                output = TutorResponseParser.parse(result.content(), sources.size());
                output.citations = citationsFrom(sources, output.usedSources);
                engine = ENGINE_OPENAI;
                model = result.model();
                tokens = result.promptTokens() + result.completionTokens();
            } catch (RuntimeException e) {
                log.warn("[AI_TUTOR] OpenAI không trả lời được, dùng bộ máy dự phòng: {}", e.getMessage());
                output = null;
            }
        }
        if (output == null) {
            output = fallbackTutor(mode, gradeLevel, message, topic, studentAnswer, sources);
            tokens = output.reply.length() / 4;
        }

        // Bước 5 (transaction ngắn): lưu câu trả lời.
        final String reply = output.reply;
        final int usedTokens = tokens;
        tx.executeWithoutResult(status -> messageRepository.save(ChatMessage.builder()
                .sessionId(p.sessionId()).senderRole("ASSISTANT").content(reply).tokensUsed(usedTokens).build()));

        int remaining = Math.max(0, (int) (dailyQuota - (p.usedToday() + 1)));
        return AiChatDto.ChatResponse.builder()
                .sessionId(p.sessionId())
                .reply(output.reply)
                .socraticHint("SOCRATIC".equals(mode))
                .mode(mode)
                .gradeLevel(gradeLevel)
                .stepByStepHints(output.stepByStepHints)
                .interactiveQuiz(output.interactiveQuiz)
                .citations(output.citations)
                .misconceptionReason(output.misconceptionReason)
                .safetyWarning(safetyWarning)
                .dailyQuotaRemaining(remaining)
                .engine(engine)
                .model(model)
                .knowledgeSourcesFound(sources.size())
                .timestamp(Instant.now())
                .build();
    }

    public AiChatDto.ChatResponse processAdminChat(UUID userId, AiChatDto.ChatRequest req) {
        String question = maskPii(req.getMessage().trim());

        Prepared p = tx.execute(status -> {
            ChatSession session = sessionRepository.findFirstByUserIdAndSessionTypeOrderByCreatedAtDesc(userId, "ADMIN")
                    .orElseGet(() -> createSession(userId, "ADMIN", "Tra cứu quản trị"));
            List<Message> history = loadHistory(session.getId());
            messageRepository.save(ChatMessage.builder()
                    .sessionId(session.getId()).senderRole("USER").content(question).tokensUsed(0).build());
            return new Prepared(session.getId(), 0, history);
        });

        List<KnowledgeRetriever.RetrievedChunk> sources = safeRetrieve(question, KnowledgeRetriever.Scope.everything(), userId);

        String reply = null;
        List<AiChatDto.CitationDto> citations = new ArrayList<>();
        String engine = ENGINE_FALLBACK;
        String model = null;
        int tokens = 0;
        if (canUseLlm()) {
            try {
                OpenAiClient.ChatResult result = openAiClient.chat(
                        TutorPromptBuilder.buildAdminMessages(sources, p.history(), question), true);
                usageService.recordChat(userId, result.model(), result.promptTokens(), result.completionTokens());
                TutorOutput out = TutorResponseParser.parse(result.content(), sources.size());
                reply = out.reply;
                citations = citationsFrom(sources, out.usedSources);
                engine = ENGINE_OPENAI;
                model = result.model();
                tokens = result.promptTokens() + result.completionTokens();
            } catch (RuntimeException e) {
                log.warn("[AI_ADMIN] OpenAI không trả lời được, dùng bộ máy dự phòng: {}", e.getMessage());
            }
        }
        if (reply == null) {
            reply = ruleBasedTutor.generateAdminGuidanceResponse(question);
            tokens = reply.length() / 4;
        }

        final String finalReply = reply;
        final int usedTokens = tokens;
        tx.executeWithoutResult(status -> messageRepository.save(ChatMessage.builder()
                .sessionId(p.sessionId()).senderRole("ASSISTANT").content(finalReply).tokensUsed(usedTokens).build()));

        return AiChatDto.ChatResponse.builder()
                .sessionId(p.sessionId())
                .reply(reply)
                .socraticHint(false)
                .citations(citations)
                .dailyQuotaRemaining(999)
                .engine(engine)
                .model(model)
                .knowledgeSourcesFound(sources.size())
                .timestamp(Instant.now())
                .build();
    }

    public List<AiChatDto.MessageItem> getSessionHistory(UUID sessionId, UUID userId) {
        ChatSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND));
        if (!session.getUserId().equals(userId)) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND);
        }
        return messageRepository.findBySessionIdOrderByCreatedAtAsc(sessionId).stream()
                .map(m -> AiChatDto.MessageItem.builder()
                        .id(m.getId())
                        .senderRole(m.getSenderRole())
                        .content(m.getContent())
                        .createdAt(m.getCreatedAt())
                        .build())
                .toList();
    }

    private boolean canUseLlm() {
        if (!openAiClient.isConfigured()) return false;
        if (usageService.isBudgetExhausted()) {
            log.warn("[AI] Đã chạm trần ngân sách OpenAI tháng này, dùng bộ máy dự phòng.");
            return false;
        }
        return true;
    }

    private List<KnowledgeRetriever.RetrievedChunk> safeRetrieve(String query, KnowledgeRetriever.Scope scope, UUID userId) {
        try {
            return retriever.retrieve(query, scope, userId);
        } catch (RuntimeException e) {
            log.warn("[AI] Không tìm được tài liệu trong kho tri thức: {}", e.getMessage());
            return List.of();
        }
    }

    /** Lịch sử gần nhất của phiên (cũ → mới), tối đa history-messages tin. */
    private List<Message> loadHistory(UUID sessionId) {
        int limit = Math.max(0, Math.min(20, aiProperties.getHistoryMessages()));
        if (limit == 0) return List.of();
        List<ChatMessage> recent = new ArrayList<>(messageRepository.findTop20BySessionIdOrderByCreatedAtDesc(sessionId));
        if (recent.size() > limit) recent = recent.subList(0, limit);
        Collections.reverse(recent);
        List<Message> out = new ArrayList<>();
        for (ChatMessage m : recent) {
            String content = m.getContent().length() > 2000 ? m.getContent().substring(0, 2000) : m.getContent();
            out.add("ASSISTANT".equals(m.getSenderRole()) ? Message.assistant(content) : Message.user(content));
        }
        return out;
    }

    private TutorOutput fallbackTutor(String mode, int gradeLevel, String message, TutorPromptBuilder.TopicContext topic,
                                      String studentAnswer, List<KnowledgeRetriever.RetrievedChunk> sources) {
        TutorOutput out = ruleBasedTutor.generateTutorResponse(mode, gradeLevel, message, topic.lessonTitle(), topic.subject(), studentAnswer);
        if (!sources.isEmpty()) {
            // Có tài liệu đúng chủ đề: trích đoạn liên quan nhất thay cho trích dẫn SGK mẫu.
            KnowledgeRetriever.RetrievedChunk best = sources.get(0);
            String excerpt = best.content().length() > 400 ? best.content().substring(0, 400) + "…" : best.content();
            out.reply = "Theo tài liệu \"" + best.documentTitle() + "\": " + excerpt + "\n\n" + out.reply;
            out.citations = citationsFrom(sources, null);
        }
        return out;
    }

    /** Trích dẫn chỉ lấy từ tài liệu thật trong kho tri thức (không để model tự đặt nguồn). */
    static List<AiChatDto.CitationDto> citationsFrom(List<KnowledgeRetriever.RetrievedChunk> sources, List<Integer> used) {
        List<AiChatDto.CitationDto> out = new ArrayList<>();
        for (int i = 0; i < sources.size(); i++) {
            if (used != null && !used.contains(i + 1)) continue;
            KnowledgeRetriever.RetrievedChunk s = sources.get(i);
            boolean isLesson = KnowledgeDocument.SOURCE_LESSON.equals(s.sourceType());
            out.add(AiChatDto.CitationDto.builder()
                    .title("[" + (i + 1) + "] " + s.documentTitle())
                    .chapter("Đoạn " + (s.chunkIndex() + 1))
                    .sourceBook(isLesson ? "Bài học DMKLab" : (s.originalFilename() != null ? s.originalFilename() : "Tài liệu tải lên"))
                    .videoTime(null)
                    .targetUrl(isLesson && s.lessonId() != null ? "/?lessonId=" + s.lessonId() : null)
                    .build());
        }
        return out;
    }

    private ChatSession createSession(UUID userId, String type, String title) {
        return sessionRepository.save(ChatSession.builder()
                .userId(userId)
                .sessionType(type)
                .title(title != null ? title : ("Phiên học " + type))
                .build());
    }

    /**
     * Kiểm tra và bảo vệ dữ liệu học sinh (PII Detection & Safety Filter)
     */
    private String detectPiiAndHarmfulContent(String message) {
        if (PHONE_PATTERN.matcher(message).find()) {
            return "Hệ thống bảo vệ dữ liệu học sinh: Phát hiện số điện thoại trong tin nhắn! Vui lòng không chia sẻ số điện thoại cá nhân trên môi trường học trực tuyến.";
        }
        if (CCCD_PATTERN.matcher(message).find() || ID_WITH_KEYWORD_PATTERN.matcher(message).find()) {
            return "Hệ thống bảo vệ dữ liệu học sinh: Phát hiện dãy số định danh/CCCD! Để bảo vệ quyền riêng tư, tuyệt đối không chia sẻ thông tin căn cước.";
        }
        if (EMAIL_PATTERN.matcher(message).find()) {
            return "Hệ thống bảo mật: Vui lòng không gửi địa chỉ email cá nhân vào khung trò chuyện.";
        }
        if (INJECTION_PATTERN.matcher(message).find()) {
            return "Cảnh báo an toàn AI: Phát hiện câu lệnh bất thường (Prompt Injection/Jailbreak). Gia sư AI tuân thủ nghiêm ngặt chuẩn sư phạm K-12 và không bỏ qua nguyên tắc giảng dạy!";
        }
        return null;
    }

    static String maskPii(String message) {
        String masked = PHONE_PATTERN.matcher(message).replaceAll(MASK);
        masked = CCCD_PATTERN.matcher(masked).replaceAll(MASK);
        masked = ID_WITH_KEYWORD_PATTERN.matcher(masked).replaceAll("$1" + MASK);
        return EMAIL_PATTERN.matcher(masked).replaceAll(MASK);
    }
}
