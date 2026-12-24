package com.example.learning.ai.knowledge;

import com.example.learning.academics.entity.Subject;
import com.example.learning.academics.repository.SubjectRepository;
import com.example.learning.ai.config.AiProperties;
import com.example.learning.ai.llm.OpenAiClient;
import com.example.learning.ai.usage.AiUsageService;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Nạp tài liệu vào kho tri thức của gia sư AI: trích chữ, cắt đoạn, vector hóa bằng OpenAI embeddings
 * (nếu đã cấu hình), lưu kèm phạm vi chủ đề (môn, bài, khối lớp).
 * Gọi OpenAI nằm NGOÀI transaction để không giữ kết nối DB trong lúc chờ mạng.
 */
@Slf4j
@Service
public class KnowledgeService {

    public record DocumentView(UUID id, String title, String sourceType, String originalFilename,
                               UUID subjectId, String subjectName, UUID lessonId, Integer gradeLevel,
                               int charCount, int chunkCount, int embeddedChunkCount, java.time.Instant createdAt) {
    }

    public record TopicView(UUID subjectId, String subjectName, String gradeName, int gradeLevel) {
    }

    public record SyncResult(int lessons, int chunks, int embeddedChunks) {
    }

    private static final int MAX_TITLE = 200;

    private final KnowledgeDocumentRepository documentRepository;
    private final KnowledgeChunkRepository chunkRepository;
    private final SubjectRepository subjectRepository;
    private final LessonRepository lessonRepository;
    private final OpenAiClient openAiClient;
    private final AiUsageService usageService;
    private final AiProperties properties;
    private final TransactionTemplate tx;

    public KnowledgeService(KnowledgeDocumentRepository documentRepository, KnowledgeChunkRepository chunkRepository,
                            SubjectRepository subjectRepository, LessonRepository lessonRepository,
                            OpenAiClient openAiClient, AiUsageService usageService, AiProperties properties,
                            PlatformTransactionManager transactionManager) {
        this.documentRepository = documentRepository;
        this.chunkRepository = chunkRepository;
        this.subjectRepository = subjectRepository;
        this.lessonRepository = lessonRepository;
        this.openAiClient = openAiClient;
        this.usageService = usageService;
        this.properties = properties;
        this.tx = new TransactionTemplate(transactionManager);
    }

    /** Nạp một tài liệu tải lên (PDF/.txt/.md), gắn với môn học (tùy chọn) và khối lớp (tùy chọn). */
    public DocumentView ingestUpload(String filename, byte[] bytes, String title, UUID subjectId,
                                     Integer gradeLevel, UUID uploadedBy) {
        String name = filename == null ? "" : filename.trim();
        if (name.isEmpty() || name.length() > 255 || name.contains("/") || name.contains("\\") || name.contains("..")) {
            throw new IllegalArgumentException("Tên tệp không hợp lệ.");
        }
        if (!DocumentTextExtractor.isSupported(name)) {
            throw new IllegalArgumentException("Chỉ hỗ trợ tài liệu .pdf, .txt hoặc .md.");
        }
        if (gradeLevel != null && (gradeLevel < 1 || gradeLevel > 12)) {
            throw new IllegalArgumentException("Khối lớp phải từ 1 đến 12.");
        }
        Integer grade = gradeLevel;
        if (subjectId != null) {
            Subject subject = subjectRepository.findWithGradeById(subjectId)
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy môn học đã chọn."));
            if (grade == null) grade = subject.getGrade().getDisplayOrder();
        }

        String text = DocumentTextExtractor.extract(name, bytes);
        int maxChars = properties.getRetrieval().getMaxDocumentChars();
        if (text.length() > maxChars) text = text.substring(0, maxChars);

        String docTitle = (title == null || title.isBlank()) ? name : title.trim();
        if (docTitle.length() > MAX_TITLE) docTitle = docTitle.substring(0, MAX_TITLE);

        List<String> pieces = TextChunker.chunk(text, properties.getRetrieval().getChunkSize(), properties.getRetrieval().getChunkOverlap());
        List<float[]> vectors = tryEmbed(pieces, uploadedBy);

        KnowledgeDocument doc = KnowledgeDocument.builder()
                .title(docTitle).sourceType(KnowledgeDocument.SOURCE_UPLOAD).originalFilename(name)
                .subjectId(subjectId).gradeLevel(grade).charCount(text.length()).uploadedBy(uploadedBy)
                .build();
        KnowledgeDocument saved = tx.execute(status -> saveDocumentWithChunks(doc, pieces, vectors));
        log.info("[KNOWLEDGE] Đã nạp tài liệu '{}' ({} đoạn, {} đã vector hóa)", docTitle, saved.getChunkCount(), saved.getEmbeddedChunkCount());
        return toView(saved, subjectNames());
    }

    /** Đồng bộ toàn bộ bài học đã xuất bản (tiêu đề + mô tả) vào kho tri thức. Không đưa đáp án trắc nghiệm vào. */
    public SyncResult syncLessons(UUID actorId) {
        List<Lesson> lessons = lessonRepository.findPublishedWithSubjectAndGrade();
        int chunks = 0, embedded = 0;
        for (Lesson lesson : lessons) {
            String text = lessonText(lesson);
            List<String> pieces = TextChunker.chunk(text, properties.getRetrieval().getChunkSize(), properties.getRetrieval().getChunkOverlap());
            if (pieces.isEmpty()) continue;
            List<float[]> vectors = tryEmbed(pieces, actorId);
            String title = lesson.getTitle().length() > MAX_TITLE ? lesson.getTitle().substring(0, MAX_TITLE) : lesson.getTitle();
            KnowledgeDocument doc = KnowledgeDocument.builder()
                    .title(title).sourceType(KnowledgeDocument.SOURCE_LESSON)
                    .lessonId(lesson.getId()).subjectId(lesson.getSubject().getId())
                    .gradeLevel(lesson.getSubject().getGrade().getDisplayOrder())
                    .charCount(text.length()).uploadedBy(actorId)
                    .build();
            KnowledgeDocument saved = tx.execute(status -> {
                documentRepository.findFirstByLessonIdAndSourceType(lesson.getId(), KnowledgeDocument.SOURCE_LESSON)
                        .ifPresent(old -> {
                            chunkRepository.deleteByDocumentId(old.getId());
                            documentRepository.delete(old);
                            documentRepository.flush();
                        });
                return saveDocumentWithChunks(doc, pieces, vectors);
            });
            chunks += saved.getChunkCount();
            embedded += saved.getEmbeddedChunkCount();
        }
        return new SyncResult(lessons.size(), chunks, embedded);
    }

    /** Vector hóa các đoạn chưa có embedding (ví dụ nạp lúc chưa có khóa OpenAI). Tối đa 200 đoạn mỗi lần gọi. */
    public int reindexMissingEmbeddings(UUID actorId) {
        if (!openAiClient.isConfigured()) {
            throw new IllegalStateException("Chưa cấu hình OPENAI_API_KEY nên chưa thể vector hóa tài liệu.");
        }
        List<KnowledgeChunk> missing = chunkRepository.findTop200ByEmbeddingIsNullOrderByCreatedAtAsc();
        if (missing.isEmpty()) return 0;
        List<float[]> vectors = tryEmbed(missing.stream().map(KnowledgeChunk::getContent).toList(), actorId);
        if (vectors == null) return 0;
        String model = properties.getOpenai().getEmbeddingModel();
        tx.executeWithoutResult(status -> {
            for (int i = 0; i < missing.size(); i++) {
                KnowledgeChunk c = missing.get(i);
                c.setEmbedding(VectorCodec.encode(vectors.get(i)));
                c.setEmbeddingModel(model);
            }
            chunkRepository.saveAll(missing);
            Set<UUID> docIds = missing.stream().map(KnowledgeChunk::getDocumentId).collect(Collectors.toSet());
            for (KnowledgeDocument d : documentRepository.findAllById(docIds)) {
                d.setEmbeddedChunkCount((int) chunkRepository.countByDocumentIdAndEmbeddingIsNotNull(d.getId()));
            }
        });
        return missing.size();
    }

    public List<DocumentView> listDocuments() {
        Map<UUID, String> names = subjectNames();
        return documentRepository.findAllByOrderByCreatedAtDesc().stream().map(d -> toView(d, names)).toList();
    }

    public void deleteDocument(UUID id) {
        tx.executeWithoutResult(status -> {
            KnowledgeDocument doc = documentRepository.findById(id)
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài liệu."));
            chunkRepository.deleteByDocumentId(doc.getId());
            documentRepository.delete(doc);
        });
    }

    public List<TopicView> listTopics() {
        return subjectRepository.findAllWithGrade().stream()
                .map(s -> new TopicView(s.getId(), s.getName(), s.getGrade().getName(), s.getGrade().getDisplayOrder()))
                .toList();
    }

    static String lessonText(Lesson lesson) {
        StringBuilder sb = new StringBuilder();
        sb.append("Bài học: ").append(lesson.getTitle());
        if (lesson.getSubject() != null) sb.append("\nMôn: ").append(lesson.getSubject().getName());
        if (lesson.getDescription() != null && !lesson.getDescription().isBlank()) {
            sb.append("\n\n").append(lesson.getDescription().trim());
        }
        return sb.toString();
    }

    /** Vector hóa; trả về null (không ném lỗi) nếu chưa cấu hình, hết ngân sách hoặc OpenAI lỗi. */
    private List<float[]> tryEmbed(List<String> pieces, UUID userId) {
        if (pieces.isEmpty() || !openAiClient.isConfigured() || usageService.isBudgetExhausted()) return null;
        try {
            OpenAiClient.EmbeddingResult er = openAiClient.embed(pieces);
            usageService.recordEmbedding(userId, er.model(), er.promptTokens());
            return er.vectors().size() == pieces.size() ? er.vectors() : null;
        } catch (OpenAiClient.LlmException e) {
            log.warn("[KNOWLEDGE] Không vector hóa được, lưu đoạn chưa có embedding (dùng tìm theo từ khóa): {}", e.getMessage());
            return null;
        }
    }

    private KnowledgeDocument saveDocumentWithChunks(KnowledgeDocument doc, List<String> pieces, List<float[]> vectors) {
        doc.setChunkCount(pieces.size());
        doc.setEmbeddedChunkCount(vectors == null ? 0 : pieces.size());
        KnowledgeDocument saved = documentRepository.save(doc);
        String model = properties.getOpenai().getEmbeddingModel();
        List<KnowledgeChunk> chunks = new ArrayList<>(pieces.size());
        for (int i = 0; i < pieces.size(); i++) {
            chunks.add(KnowledgeChunk.builder()
                    .documentId(saved.getId()).chunkIndex(i).content(pieces.get(i))
                    .embedding(vectors == null ? null : VectorCodec.encode(vectors.get(i)))
                    .embeddingModel(vectors == null ? null : model)
                    .lessonId(saved.getLessonId()).subjectId(saved.getSubjectId()).gradeLevel(saved.getGradeLevel())
                    .build());
        }
        chunkRepository.saveAll(chunks);
        return saved;
    }

    private Map<UUID, String> subjectNames() {
        return subjectRepository.findAll().stream().collect(Collectors.toMap(Subject::getId, Subject::getName, (a, b) -> a));
    }

    private static DocumentView toView(KnowledgeDocument d, Map<UUID, String> subjectNames) {
        return new DocumentView(d.getId(), d.getTitle(), d.getSourceType(), d.getOriginalFilename(),
                d.getSubjectId(), d.getSubjectId() == null ? null : subjectNames.get(d.getSubjectId()),
                d.getLessonId(), d.getGradeLevel(), d.getCharCount(), d.getChunkCount(), d.getEmbeddedChunkCount(),
                d.getCreatedAt());
    }
}
