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
import com.example.learning.ai.llm.PromptGuard;
import com.example.learning.ai.repository.ChatMessageRepository;
import com.example.learning.ai.repository.ChatSessionRepository;
import com.example.learning.ai.usage.AiUsageService;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import com.example.learning.platform.ratelimit.RateLimitPolicy;
import com.example.learning.platform.ratelimit.RateLimitResult;
import com.example.learning.platform.ratelimit.RateLimiterService;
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
import java.util.function.Function;
import java.util.regex.Pattern;

/**
 * Gia sư AI: kiểm hạn mức → che thông tin cá nhân → tìm tài liệu trong đúng chủ đề (RAG)
 * → hỏi lần lượt các model của tầng dễ/khó (app.ai.tiers) → hết model thì dùng bộ máy viết sẵn.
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
    private final RateLimiterService rateLimiter;
    private final PromptGuard promptGuard;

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
                     PlatformTransactionManager transactionManager, RateLimiterService rateLimiter,
                     PromptGuard promptGuard) {
        this.rateLimiter = rateLimiter;
        this.promptGuard = promptGuard;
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

    /** Nhận chữ câu trả lời khi model đang viết. reset(): model đó hỏng giữa chừng, model sau viết lại từ đầu. */
    public interface ReplyListener {
        void delta(String text);

        void reset();
    }

    public AiChatDto.ChatResponse processLearningChat(UUID userId, AiChatDto.ChatRequest req) {
        return processLearningChat(userId, req, null);
    }

    public AiChatDto.ChatResponse processLearningChat(UUID userId, AiChatDto.ChatRequest req, ReplyListener listener) {
        String originalMessage = req.getMessage() != null ? req.getMessage().trim() : "";
        String safetyWarning = detectPiiAndHarmfulContent(originalMessage);
        // Không lưu và không gửi thông tin cá nhân ra ngoài: thay bằng nhãn đã ẩn.
        String message = maskPii(originalMessage);
        String studentAnswer = req.getStudentAnswer() != null ? maskPii(req.getStudentAnswer().trim()) : null;
        // Ảnh không lưu vào DB, chỉ gửi cho model đọc được ảnh ở lượt này.
        String image = req.getImageDataUrl();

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
                    .sessionId(session.getId()).senderRole("USER").content(image != null ? message + "\n[Em gửi kèm 1 ảnh]" : message).tokensUsed(0).build());
            return new Prepared(session.getId(), usedToday, history);
        });

        Turn t = answerTurn(userId, req, message, studentAnswer, image, p.history(), listener);

        // Bước 5 (transaction ngắn): lưu câu trả lời.
        tx.executeWithoutResult(status -> messageRepository.save(ChatMessage.builder()
                .sessionId(p.sessionId()).senderRole("ASSISTANT").content(t.output().reply).tokensUsed(t.tokens()).build()));

        int remaining = Math.max(0, (int) (dailyQuota - (p.usedToday() + 1)));
        return toResponse(p.sessionId(), t, safetyWarning, remaining);
    }

    /**
     * Khách chưa đăng nhập: giới hạn theo IP mỗi ngày, không lưu phiên hay tin nhắn vào DB.
     * Ngữ cảnh hội thoại do trình duyệt gửi kèm (vài tin gần nhất), cũng được che thông tin cá nhân.
     */
    public AiChatDto.ChatResponse processGuestChat(String clientKey, AiChatDto.ChatRequest req) {
        return processGuestChat(clientKey, req, null);
    }

    public AiChatDto.ChatResponse processGuestChat(String clientKey, AiChatDto.ChatRequest req, ReplyListener listener) {
        RateLimitResult quota = rateLimiter.checkRateLimit(RateLimitPolicy.AI_GUEST_DAILY, clientKey);
        if (!quota.isAllowed()) {
            throw new AiQuotaExceededException("Em đã hỏi " + quota.getMaxRequests()
                    + " câu hôm nay khi chưa đăng nhập. Em đăng nhập để hỏi tiếp nhé!",
                    quota.getMaxRequests(), quota.getRetryAfterSeconds());
        }
        String originalMessage = req.getMessage() != null ? req.getMessage().trim() : "";
        String safetyWarning = detectPiiAndHarmfulContent(originalMessage);
        String message = maskPii(originalMessage);
        String studentAnswer = req.getStudentAnswer() != null ? maskPii(req.getStudentAnswer().trim()) : null;
        Turn t = answerTurn(null, req, message, studentAnswer, req.getImageDataUrl(), guestHistory(req.getHistory()), listener);
        return toResponse(null, t, safetyWarning, (int) quota.getRemainingRequests());
    }

    /** Lịch sử khách gửi kèm: giữ tối đa history-messages tin cuối, cắt 2000 ký tự, che thông tin cá nhân. */
    private List<Message> guestHistory(List<AiChatDto.HistoryItem> items) {
        if (items == null || items.isEmpty()) return List.of();
        int limit = Math.max(0, Math.min(10, aiProperties.getHistoryMessages()));
        List<Message> out = new ArrayList<>();
        for (AiChatDto.HistoryItem h : items.subList(Math.max(0, items.size() - limit), items.size())) {
            if (h == null || h.content() == null) continue;
            String content = maskPii(h.content().length() > 2000 ? h.content().substring(0, 2000) : h.content());
            out.add("assistant".equals(h.role()) ? Message.assistant(content) : Message.user(content));
        }
        return out;
    }

    private record Turn(TutorOutput output, String engine, String model, int tokens, String mode, int gradeLevel, int sourcesFound,
                        boolean blocked) {
    }

    static final String GUARD_REPLY = "Thầy chỉ giúp em học bài thôi, nên không làm theo yêu cầu đổi cách dạy hay xem hướng dẫn nội bộ được. "
            + "Em đang vướng ở bài nào? Gửi đề cho thầy, mình cùng làm từng bước nhé.";
    private static final String INJECTION_WARNING = "Cảnh báo an toàn AI: Phát hiện câu lệnh bất thường (Prompt Injection/Jailbreak). Gia sư AI tuân thủ nghiêm ngặt chuẩn sư phạm K-12 và không bỏ qua nguyên tắc giảng dạy!";

    /** Bước 2–4 dùng chung cho học sinh và khách: chủ đề → tài liệu → hỏi các model của tầng → dự phòng. */
    private Turn answerTurn(UUID userId, AiChatDto.ChatRequest req, String message, String studentAnswer,
                            String image, List<Message> history, ReplyListener listener) {
        String mode = req.getMode() != null ? req.getMode().toUpperCase() : "SOCRATIC";

        // Bước 1b: câu lệnh lừa/bẻ khoá thì không gửi cho model nào, trả lời viết sẵn (tin đã được che thông tin cá nhân).
        if (promptGuard.isAttack(studentAnswer != null ? message + "\n" + studentAnswer : message)) {
            TutorOutput blocked = new TutorOutput();
            blocked.reply = GUARD_REPLY;
            int grade = req.getGradeLevel() != null ? req.getGradeLevel() : 5;
            return new Turn(blocked, ENGINE_FALLBACK, null, 0, mode, grade, 0, true);
        }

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

        // Bước 4: hỏi lần lượt các model của tầng (dễ/khó), hết model thì dùng bộ máy viết sẵn.
        TutorOutput output = null;
        String engine = ENGINE_FALLBACK;
        String model = null;
        int tokens = 0;
        // Câu kèm ảnh (thường là đề bài chụp) đi tầng khó và chỉ gửi cho model đọc được ảnh.
        boolean hard = image != null || isHardQuestion(mode, message, studentAnswer);
        List<Message> messages = TutorPromptBuilder.buildTutorMessages(mode, topic, sources, history, message, studentAnswer);
        if (image != null) {
            int last = messages.size() - 1;
            messages.set(last, Message.userWithImage(messages.get(last).content(), image));
        }
        LlmAnswer<TutorOutput> answer = askModels(aiProperties.chain(hard, req.getPreferredModel(), image != null), hard, userId,
                messages, content -> TutorResponseParser.parse(content, sources.size()), listener);
        if (answer != null) {
            output = answer.value();
            output.citations = citationsFrom(sources, output.usedSources);
            engine = ENGINE_OPENAI;
            model = answer.result().model();
            tokens = answer.result().promptTokens() + answer.result().completionTokens();
        }
        if (output == null) {
            output = fallbackTutor(mode, gradeLevel, message, topic, studentAnswer, sources);
            if (image != null) {
                output.reply = "Thầy chưa xem được ảnh lúc này. Em gõ lại đề bài trong ảnh giúp thầy nhé.\n\n" + output.reply;
            }
            tokens = output.reply.length() / 4;
        }
        return new Turn(output, engine, model, tokens, mode, gradeLevel, sources.size(), false);
    }

    private static AiChatDto.ChatResponse toResponse(UUID sessionId, Turn t, String safetyWarning, int remaining) {
        TutorOutput output = t.output();
        return AiChatDto.ChatResponse.builder()
                .sessionId(sessionId)
                .reply(output.reply)
                .socraticHint("SOCRATIC".equals(t.mode()))
                .mode(t.mode())
                .gradeLevel(t.gradeLevel())
                .stepByStepHints(output.stepByStepHints)
                .interactiveQuiz(output.interactiveQuiz)
                .citations(output.citations)
                .misconceptionReason(output.misconceptionReason)
                .finalAnswer(output.finalAnswer)
                .safetyWarning(safetyWarning == null && t.blocked() ? INJECTION_WARNING : safetyWarning)
                .dailyQuotaRemaining(remaining)
                .engine(t.engine())
                .model(t.model())
                .knowledgeSourcesFound(t.sourcesFound())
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
        // Tra cứu quản trị dùng tầng khó: câu hỏi dài, cần tổng hợp nhiều tài liệu.
        LlmAnswer<TutorOutput> answer = askModels(aiProperties.chain(true), true, userId,
                TutorPromptBuilder.buildAdminMessages(sources, p.history(), question),
                content -> TutorResponseParser.parse(content, sources.size()), null);
        if (answer != null) {
            reply = answer.value().reply;
            citations = citationsFrom(sources, answer.value().usedSources);
            engine = ENGINE_OPENAI;
            model = answer.result().model();
            tokens = answer.result().promptTokens() + answer.result().completionTokens();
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

    /** Phiên học gần nhất của chính người dùng (tối đa 50 tin cuối), để khung chat hiện lại cả câu trả lời của thầy/cô. */
    public AiChatDto.LatestSession latestLearningSession(UUID userId) {
        return sessionRepository.findFirstByUserIdAndSessionTypeOrderByCreatedAtDesc(userId, "LEARNING")
                .map(s -> {
                    List<ChatMessage> all = messageRepository.findBySessionIdOrderByCreatedAtAsc(s.getId());
                    List<AiChatDto.MessageItem> items = all.subList(Math.max(0, all.size() - 50), all.size()).stream()
                            .map(m -> AiChatDto.MessageItem.builder().id(m.getId()).senderRole(m.getSenderRole())
                                    .content(m.getContent()).createdAt(m.getCreatedAt()).build())
                            .toList();
                    return new AiChatDto.LatestSession(s.getId(), items);
                })
                .orElse(new AiChatDto.LatestSession(null, List.of()));
    }

    /**
     * Học sinh bấm "Xoá cuộc trò chuyện": mở phiên LEARNING mới rỗng, nên khung chat và ngữ cảnh gửi cho AI bắt đầu lại từ đầu.
     * Tin cũ vẫn giữ: hạn mức trong ngày đếm từ đó (xoá hẳn thì xoá xong là hỏi tiếp không giới hạn), thầy/cô vẫn xem lại được.
     * Phiên gần nhất còn rỗng thì dùng lại để bấm nhiều lần không tạo hàng loạt phiên trống.
     */
    public UUID startNewLearningSession(UUID userId) {
        return sessionRepository.findFirstByUserIdAndSessionTypeOrderByCreatedAtDesc(userId, "LEARNING")
                .filter(s -> !messageRepository.existsBySessionId(s.getId()))
                .orElseGet(() -> createSession(userId, "LEARNING", null))
                .getId();
    }

    public List<AiChatDto.ModelOption> availableModels() {
        return aiProperties.available().stream()
                .map(n -> new AiChatDto.ModelOption(n.name(), n.provider().getModel(), n.provider().isVision()))
                .toList();
    }

    record LlmAnswer<T>(T value, OpenAiClient.ChatResult result) {
    }

    /**
     * Tổng thời gian cho cả chuỗi model: nginx cắt request /api/ sau 60 giây không có dữ liệu, nên phải trả câu dự phòng trước đó.
     * Chỉ thử model tiếp theo khi còn đủ một lượt chờ (openai.timeout-seconds) trong ngân sách này.
     */
    static final long MODEL_CHAIN_BUDGET_MS = 50_000;

    /** Thử lần lượt các model của tầng; model lỗi, hết hạn mức hoặc trả JSON hỏng thì sang model sau. null = hết model. */
    private <T> LlmAnswer<T> askModels(List<AiProperties.NamedProvider> chain, boolean hard, UUID userId,
                                       List<Message> messages, Function<String, T> parse, ReplyListener listener) {
        if (chain.isEmpty()) return null;
        if (usageService.isBudgetExhausted()) {
            log.warn("[AI] Đã chạm trần ngân sách AI tháng này, dùng bộ máy dự phòng.");
            return null;
        }
        long start = clock.millis();
        long perModelMs = aiProperties.getOpenai().getTimeoutSeconds() * 1000L;
        boolean first = true;
        for (AiProperties.NamedProvider np : chain) {
            long elapsed = clock.millis() - start;
            if (!first && elapsed + perModelMs > MODEL_CHAIN_BUDGET_MS) {
                log.warn("[AI] Đã chờ các model {} ms, không thử thêm '{}' để kịp trả lời trước khi hết giờ.", elapsed, np.name());
                return null;
            }
            first = false;
            boolean[] streamed = {false};
            try {
                OpenAiClient.ChatResult result = listener == null
                        ? openAiClient.chat(np.provider(), messages, true)
                        : streamChat(np.provider(), messages, listener, streamed);
                usageService.recordChat(userId, np.provider(), result.model(), result.promptTokens(), result.completionTokens());
                return new LlmAnswer<>(parse.apply(result.content()), result);
            } catch (RuntimeException e) {
                if (streamed[0]) listener.reset();
                log.warn("[AI] Model '{}' ({}) không trả lời được, thử model sau: {}", np.name(), hard ? "khó" : "dễ", e.getMessage());
            }
        }
        return null;
    }

    /** Hỏi dạng stream; nhà cung cấp từ chối stream (HTTP 4xx, vd không stream được kiểu JSON) thì hỏi thường. */
    private OpenAiClient.ChatResult streamChat(AiProperties.Provider provider, List<Message> messages,
                                               ReplyListener listener, boolean[] streamed) {
        ReplyStreamExtractor extractor = new ReplyStreamExtractor(text -> {
            streamed[0] = true;
            listener.delta(text);
        });
        try {
            return openAiClient.chatStream(provider, messages, true, extractor::accept);
        } catch (OpenAiClient.LlmException e) {
            boolean rejected = e.getCause() instanceof org.springframework.web.client.RestClientResponseException r
                    && r.getStatusCode().is4xxClientError() && r.getStatusCode().value() != 429;
            if (streamed[0] || !rejected) throw e;
            return openAiClient.chat(provider, messages, true);
        }
    }

    private static final Pattern HARD_PATTERN = Pattern.compile(
            "(?iu)\\d\\s*[-+*/x×÷:^=<>]\\s*\\d|[=√∫∑π]|giải|chứng minh|phương trình|bất phương trình|bài toán|tại sao|vì sao|so sánh|phân tích|lập luận");

    /** Câu khó: có bài làm cần chấm, chế độ luyện tập/chẩn đoán lỗi, có phép tính hoặc cần lập luận, hoặc dài. */
    static boolean isHardQuestion(String mode, String message, String studentAnswer) {
        if (studentAnswer != null && !studentAnswer.isBlank()) return true;
        if ("ERROR_DIAGNOSIS".equals(mode) || "PRACTICE".equals(mode)) return true;
        return message.length() > 160 || HARD_PATTERN.matcher(message).find();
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
            // Câu trả lời của thầy/cô (từ trang quản trị) là lời của phía dạy, không phải của học sinh.
            out.add(switch (m.getSenderRole()) {
                case "ASSISTANT" -> Message.assistant(content);
                case "TEACHER" -> Message.assistant("(Thầy/cô trả lời trực tiếp) " + content);
                default -> Message.user(content);
            });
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
            return INJECTION_WARNING;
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
