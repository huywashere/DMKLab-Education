package com.example.learning.ai.knowledge;

import com.example.learning.academics.entity.Subject;
import com.example.learning.academics.repository.SubjectRepository;
import com.example.learning.ai.config.AiProperties;
import com.example.learning.ai.llm.OpenAiClient;
import com.example.learning.ai.usage.AiUsageService;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Nạp tài liệu vào kho tri thức của gia sư AI: trích chữ, cắt đoạn, vector hóa bằng model embedding đang bật
 * (OpenAI hoặc Gemini, xem {@link AiProperties#embedder()}), lưu kèm phạm vi chủ đề (môn, bài, khối lớp).
 * Gọi model nằm NGOÀI transaction để không giữ kết nối DB trong lúc chờ mạng.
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

    /** Vector của các đoạn và tên model đã tạo ra chúng. */
    private record Embedded(List<float[]> vectors, String model) {
    }

    private final KnowledgeDocumentRepository documentRepository;
    private final KnowledgeChunkRepository chunkRepository;
    private final SubjectRepository subjectRepository;
    private final LessonRepository lessonRepository;
    private final OpenAiClient openAiClient;
    private final AiUsageService usageService;
    private final AiProperties properties;
    private final PgVectorStore pgVector;
    private final TransactionTemplate tx;

    public KnowledgeService(KnowledgeDocumentRepository documentRepository, KnowledgeChunkRepository chunkRepository,
                            SubjectRepository subjectRepository, LessonRepository lessonRepository,
                            OpenAiClient openAiClient, AiUsageService usageService, AiProperties properties,
                            PgVectorStore pgVector, PlatformTransactionManager transactionManager) {
        this.documentRepository = documentRepository;
        this.chunkRepository = chunkRepository;
        this.subjectRepository = subjectRepository;
        this.lessonRepository = lessonRepository;
        this.openAiClient = openAiClient;
        this.usageService = usageService;
        this.properties = properties;
        this.pgVector = pgVector;
        this.tx = new TransactionTemplate(transactionManager);
    }

    /** Nạp một tài liệu tải lên (PDF/.txt/.md), gắn với môn học (tùy chọn) và khối lớp (tùy chọn). */
    public DocumentView ingestUpload(String filename, byte[] bytes, String title, UUID subjectId,
                                     Integer gradeLevel, UUID uploadedBy) {
        return ingest(filename, bytes, title, subjectId, gradeLevel, uploadedBy, KnowledgeDocument.SOURCE_UPLOAD, null, true, false);
    }

    /**
     * Nạp một tệp lấy từ kho lưu trữ (vd PDF trên Cloudinary). sourceRef là mã tệp trong kho, để không nạp trùng.
     * Không gắn môn/khối: tài liệu dùng chung, chỉ được chọn khi nội dung khớp câu hỏi.
     * Chưa vector hoá ngay: sách lớn vượt giới hạn tốc độ của model, để {@link #reindexMissingEmbeddings} làm dần.
     * PDF scan không có lớp chữ thì nhờ model OCR (vd Gemini) đọc, nếu đã cấu hình.
     *
     * @throws OpenAiClient.LlmException khi model OCR lỗi hoặc hết ngân sách (thử lại lượt sau)
     */
    public DocumentView ingestStoredDocument(String sourceRef, String filename, byte[] bytes) {
        return ingest(filename, bytes, null, null, null, null, KnowledgeDocument.SOURCE_STORAGE, sourceRef, false, true);
    }

    /**
     * Ghi lại tệp trong kho không đọc được (vd PDF ảnh scan) thành tài liệu rỗng, để lần quét sau không tải lại.
     * Admin xoá dòng này trong tab Kho tri thức thì tệp được thử lại.
     */
    public void recordSkippedStoredDocument(String sourceRef, String filename, String reason) {
        String title = (filename + " (bỏ qua: " + reason + ")");
        if (title.length() > MAX_TITLE) title = title.substring(0, MAX_TITLE);
        documentRepository.save(KnowledgeDocument.builder()
                .title(title).sourceType(KnowledgeDocument.SOURCE_STORAGE).sourceRef(sourceRef)
                .originalFilename(filename).build());
    }

    public boolean isIngested(String sourceRef) {
        return documentRepository.existsBySourceRef(sourceRef);
    }

    private DocumentView ingest(String filename, byte[] bytes, String title, UUID subjectId, Integer gradeLevel,
                                UUID uploadedBy, String sourceType, String sourceRef, boolean embedNow, boolean ocr) {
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

        String text;
        try {
            text = DocumentTextExtractor.extract(name, bytes);
        } catch (DocumentTextExtractor.NoTextException e) {
            AiProperties.NamedProvider reader = ocr ? properties.ocrReader() : null;
            if (reader == null || !"pdf".equals(DocumentTextExtractor.extension(name))) throw e;
            text = readScannedPdf(reader.provider(), name, bytes);
        }
        int maxChars = properties.getRetrieval().getMaxDocumentChars();
        if (text.length() > maxChars) text = text.substring(0, maxChars);

        String docTitle = (title == null || title.isBlank()) ? name : title.trim();
        if (docTitle.length() > MAX_TITLE) docTitle = docTitle.substring(0, MAX_TITLE);

        List<String> pieces = TextChunker.chunk(text, properties.getRetrieval().getChunkSize(), properties.getRetrieval().getChunkOverlap());
        Embedded vectors = embedNow ? tryEmbed(pieces, uploadedBy) : null;

        KnowledgeDocument doc = KnowledgeDocument.builder()
                .title(docTitle).sourceType(sourceType).sourceRef(sourceRef).originalFilename(name)
                .subjectId(subjectId).gradeLevel(grade).charCount(text.length()).uploadedBy(uploadedBy)
                .build();
        KnowledgeDocument saved = tx.execute(status -> saveDocumentWithChunks(doc, pieces, vectors));
        log.info("[KNOWLEDGE] Đã nạp tài liệu '{}' ({} đoạn, {} đã vector hóa)", docTitle, saved.getChunkCount(), saved.getEmbeddedChunkCount());
        return toView(saved, subjectNames());
    }

    /** Đồng bộ toàn bộ bài học đã xuất bản (tiêu đề + mô tả) vào kho tri thức. Không đưa đáp án trắc nghiệm vào. */
    public SyncResult syncLessons(UUID actorId) {
        return syncLessons(lessonRepository.findPublishedWithSubjectAndGrade(), actorId);
    }

    /** Chỉ nạp bài đã xuất bản nhưng chưa có trong kho (dùng cho đồng bộ tự động, không tốn phí làm lại bài cũ). */
    public SyncResult syncMissingLessons() {
        Set<UUID> done = documentRepository.findLessonIdsBySourceType(KnowledgeDocument.SOURCE_LESSON);
        List<Lesson> missing = lessonRepository.findPublishedWithSubjectAndGrade().stream()
                .filter(l -> !done.contains(l.getId())).toList();
        return missing.isEmpty() ? new SyncResult(0, 0, 0) : syncLessons(missing, null);
    }

    private SyncResult syncLessons(List<Lesson> lessons, UUID actorId) {
        int chunks = 0, embedded = 0;
        for (Lesson lesson : lessons) {
            String text = lessonText(lesson);
            List<String> pieces = TextChunker.chunk(text, properties.getRetrieval().getChunkSize(), properties.getRetrieval().getChunkOverlap());
            if (pieces.isEmpty()) continue;
            Embedded vectors = tryEmbed(pieces, actorId);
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

    /**
     * Vector hóa các đoạn chưa có embedding hoặc đang dùng model embedding cũ (ví dụ nạp lúc chưa có khoá,
     * hoặc vừa đổi từ OpenAI sang Gemini). Tối đa 200 đoạn mỗi lần gọi.
     */
    public int reindexMissingEmbeddings(UUID actorId) {
        return reindexMissingEmbeddings(actorId, 200);
    }

    /** Như trên, tối đa limit đoạn. Trả về 0 nếu không còn đoạn nào hoặc model từ chối (vd vượt giới hạn tốc độ). */
    public int reindexMissingEmbeddings(UUID actorId, int limit) {
        AiProperties.NamedProvider embedder = properties.embedder();
        if (embedder == null) {
            throw new IllegalStateException("Chưa có model tạo vector (cần OPENAI_API_KEY hoặc GEMINI_API_KEY) nên chưa thể vector hóa tài liệu.");
        }
        List<KnowledgeChunk> missing = chunkRepository.findByEmbeddingIsNullOrEmbeddingModelNot(
                embedder.provider().embeddingTag(), PageRequest.of(0, limit, Sort.by("createdAt")));
        if (missing.isEmpty()) return 0;
        Embedded vectors = tryEmbed(missing.stream().map(KnowledgeChunk::getContent).toList(), actorId);
        if (vectors == null) return 0;
        tx.executeWithoutResult(status -> {
            for (int i = 0; i < missing.size(); i++) {
                KnowledgeChunk c = missing.get(i);
                c.setEmbedding(VectorCodec.encode(vectors.vectors().get(i)));
                c.setEmbeddingModel(vectors.model());
            }
            chunkRepository.saveAll(missing);
            pgVector.save(missing);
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

    /** Tệp gốc trong kho đã bị xoá: gỡ bản đã nạp để gia sư AI không còn trích nội dung của nó. */
    public void deleteBySourceRef(String sourceRef) {
        if (sourceRef == null) return;
        documentRepository.findFirstBySourceRef(sourceRef).ifPresent(d -> deleteDocument(d.getId()));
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

    /** OCR một PDF scan; model trả quá ít chữ thì ném NoTextException như PDF không có chữ. */
    private String readScannedPdf(AiProperties.Provider reader, String name, byte[] bytes) {
        if (usageService.isBudgetExhausted()) {
            throw new OpenAiClient.LlmException("Đã chạm trần ngân sách AI tháng này, chưa OCR " + name, new IllegalStateException());
        }
        OpenAiClient.ChatResult r = openAiClient.readPdf(reader, bytes);
        usageService.recordOcr(null, reader, r.model(), r.promptTokens(), r.completionTokens());
        log.info("[KNOWLEDGE] OCR '{}': {} token vào, {} token ra", name, r.promptTokens(), r.completionTokens());
        return DocumentTextExtractor.requireText(r.content());
    }

    /** Vector hóa; trả về null (không ném lỗi) nếu chưa có model embedding, hết ngân sách hoặc model lỗi. */
    private Embedded tryEmbed(List<String> pieces, UUID userId) {
        AiProperties.NamedProvider embedder = properties.embedder();
        if (pieces.isEmpty() || embedder == null || usageService.isBudgetExhausted()) return null;
        try {
            OpenAiClient.EmbeddingResult er = openAiClient.embed(embedder.provider(), pieces);
            usageService.recordEmbedding(userId, embedder.provider(), er.model(), er.promptTokens());
            return er.vectors().size() == pieces.size() ? new Embedded(er.vectors(), er.model()) : null;
        } catch (OpenAiClient.LlmException e) {
            log.warn("[KNOWLEDGE] Không vector hóa được, lưu đoạn chưa có embedding (dùng tìm theo từ khóa): {}", e.getMessage());
            return null;
        }
    }

    private KnowledgeDocument saveDocumentWithChunks(KnowledgeDocument doc, List<String> pieces, Embedded vectors) {
        doc.setChunkCount(pieces.size());
        doc.setEmbeddedChunkCount(vectors == null ? 0 : pieces.size());
        KnowledgeDocument saved = documentRepository.save(doc);
        List<KnowledgeChunk> chunks = new ArrayList<>(pieces.size());
        for (int i = 0; i < pieces.size(); i++) {
            chunks.add(KnowledgeChunk.builder()
                    .documentId(saved.getId()).chunkIndex(i).content(pieces.get(i))
                    .embedding(vectors == null ? null : VectorCodec.encode(vectors.vectors().get(i)))
                    .embeddingModel(vectors == null ? null : vectors.model())
                    .lessonId(saved.getLessonId()).subjectId(saved.getSubjectId()).gradeLevel(saved.getGradeLevel())
                    .build());
        }
        // Ghi xuống bảng trước để lệnh UPDATE của pgvector thấy các dòng mới.
        chunkRepository.saveAllAndFlush(chunks);
        if (vectors != null) pgVector.save(chunks);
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
