package com.example.learning.ai.knowledge;

import com.example.learning.ai.config.AiProperties;
import com.example.learning.ai.llm.OpenAiClient;
import com.example.learning.ai.usage.AiUsageService;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

import java.text.Normalizer;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Tìm các đoạn tài liệu liên quan tới câu hỏi, GIỚI HẠN trong chủ đề hiện tại:
 * đúng bài học / môn học (kèm tài liệu chung không gắn môn), và đúng khối lớp nếu biết.
 * Ưu tiên tìm theo nghĩa (embedding + cosine, model của {@link AiProperties#embedder()});
 * nếu chưa có model tạo vector hoặc chưa vector hóa thì tìm theo từ khóa.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class KnowledgeRetriever {

    /** Phạm vi chủ đề của câu hỏi. Mọi trường đều có thể null. */
    public record Scope(UUID lessonId, UUID subjectId, Integer gradeLevel) {
        public static Scope everything() {
            return new Scope(null, null, null);
        }
    }

    public record RetrievedChunk(UUID chunkId, UUID documentId, String documentTitle, String sourceType,
                                 String originalFilename, UUID lessonId, int chunkIndex, String content,
                                 double score, String method) {
    }

    private static final double LESSON_BOOST = 0.10;
    private static final double SUBJECT_BOOST = 0.05;
    private static final double MIN_KEYWORD_SCORE = 0.2;
    private static final double HYBRID_MIN_KEYWORD_SCORE = 0.5;

    private final KnowledgeChunkRepository chunkRepository;
    private final KnowledgeDocumentRepository documentRepository;
    private final OpenAiClient openAiClient;
    private final AiUsageService usageService;
    private final AiProperties properties;
    private final PgVectorStore pgVector;

    public List<RetrievedChunk> retrieve(String query, Scope scope, UUID userId) {
        if (query == null || query.isBlank()) return List.of();
        AiProperties.Retrieval cfg = properties.getRetrieval();
        AiProperties.NamedProvider embedder = properties.embedder();
        String tag = embedder == null ? null : embedder.provider().embeddingTag();

        List<Scored> semantic = List.of();
        List<Scored> keyword = List.of();
        if (tag != null && pgVector.enabled()) {
            // Kho lớn: để Postgres tìm trên toàn bộ vector qua chỉ mục, chỉ lấy về vài đoạn gần nhất.
            float[] q = embedQuery(embedder.provider(), query, userId);
            if (q != null) {
                semantic = pgVectorScore(q, tag, scope, cfg);
                // Đoạn chưa vector hoá (model tạo vector hết lượt, tài liệu mới nạp) không có trong chỉ mục: tìm theo từ khóa.
                keyword = keywordScore(query, candidates(scopeSpec(scope).and(notEmbedded(tag)), cfg), scope);
            }
        }
        if (semantic.isEmpty()) {
            List<KnowledgeChunk> candidates = candidates(scopeSpec(scope), cfg);
            if (candidates.isEmpty()) return List.of();
            boolean anyEmbedded = tag != null && !pgVector.enabled()
                    && candidates.stream().anyMatch(c -> embeddedWith(c, tag));
            float[] q = anyEmbedded ? embedQuery(embedder.provider(), query, userId) : null;
            if (q != null) {
                List<Scored> s = new ArrayList<>();
                for (KnowledgeChunk c : candidates) {
                    if (!embeddedWith(c, tag)) continue;
                    double cos = VectorCodec.cosine(q, VectorCodec.decode(c.getEmbedding()));
                    if (cos >= cfg.getMinScore()) s.add(new Scored(c, cos + boost(c, scope)));
                }
                semantic = s;
                keyword = keywordScore(query, candidates.stream().filter(c -> !embeddedWith(c, tag)).toList(), scope);
            } else {
                keyword = keywordScore(query, candidates, scope);
            }
        }
        Set<UUID> byKeyword = new HashSet<>();
        List<Scored> top = merge(semantic, keyword, Math.max(1, cfg.getTopK()), byKeyword);
        if (top.isEmpty()) return List.of();

        Map<UUID, KnowledgeDocument> docs = documentRepository.findAllById(
                        top.stream().map(s -> s.chunk().getDocumentId()).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(KnowledgeDocument::getId, Function.identity()));

        return top.stream().map(s -> {
            KnowledgeChunk c = s.chunk();
            KnowledgeDocument d = docs.get(c.getDocumentId());
            return new RetrievedChunk(c.getId(), c.getDocumentId(),
                    d != null ? d.getTitle() : "Tài liệu",
                    d != null ? d.getSourceType() : KnowledgeDocument.SOURCE_UPLOAD,
                    d != null ? d.getOriginalFilename() : null,
                    c.getLessonId(), c.getChunkIndex(), c.getContent(), s.score(),
                    byKeyword.contains(c.getId()) ? "KEYWORD" : "SEMANTIC");
        }).toList();
    }

    /**
     * Gộp kết quả theo nghĩa và theo từ khóa (hai tập đoạn khác nhau, thang điểm khác nhau) bằng cách xen kẽ thứ hạng.
     * Khi đã có kết quả theo nghĩa, đoạn theo từ khóa phải khớp từ nửa số từ của câu hỏi trở lên mới được chen vào.
     */
    static List<Scored> merge(List<Scored> semantic, List<Scored> keyword, int topK, Set<UUID> byKeyword) {
        Comparator<Scored> best = Comparator.comparingDouble(Scored::score).reversed();
        List<Scored> sem = semantic.stream().sorted(best).toList();
        List<Scored> kw = keyword.stream()
                .filter(k -> sem.isEmpty() || k.score() >= HYBRID_MIN_KEYWORD_SCORE)
                .sorted(best).toList();
        List<Scored> out = new ArrayList<>();
        for (int i = 0; out.size() < topK && (i < sem.size() || i < kw.size()); i++) {
            if (i < sem.size()) out.add(sem.get(i));
            if (i < kw.size() && out.size() < topK) {
                out.add(kw.get(i));
                byKeyword.add(kw.get(i).chunk().getId());
            }
        }
        return out;
    }

    private List<KnowledgeChunk> candidates(Specification<KnowledgeChunk> spec, AiProperties.Retrieval cfg) {
        // shortcut: tìm theo từ khóa trong bộ nhớ trên tối đa maxCandidates đoạn mới nhất; kho lớn hơn thì chuyển sang pg_trgm/full-text.
        return chunkRepository.findAll(spec,
                PageRequest.of(0, Math.max(1, cfg.getMaxCandidates()), Sort.by(Sort.Direction.DESC, "createdAt"))).getContent();
    }

    private static boolean embeddedWith(KnowledgeChunk c, String tag) {
        return c.getEmbedding() != null && tag.equals(c.getEmbeddingModel());
    }

    /** Đoạn chưa có vector của model hiện tại (cùng điều kiện mà {@link PgVectorStore#nearest} bỏ qua). */
    static Specification<KnowledgeChunk> notEmbedded(String tag) {
        return (root, query, cb) -> cb.or(cb.isNull(root.get("embedding")), cb.isNull(root.get("embeddingModel")),
                cb.notEqual(root.get("embeddingModel"), tag));
    }

    /** Vector của câu hỏi; null nếu hết ngân sách hoặc model lỗi (khi đó tìm theo từ khóa). */
    private float[] embedQuery(AiProperties.Provider provider, String query, UUID userId) {
        if (usageService.isBudgetExhausted()) return null;
        try {
            OpenAiClient.EmbeddingResult er = openAiClient.embed(provider, List.of(query));
            usageService.recordEmbedding(userId, provider, er.model(), er.promptTokens());
            return er.vectors().get(0);
        } catch (OpenAiClient.LlmException e) {
            log.warn("[KNOWLEDGE] Không vector hóa được câu hỏi, chuyển sang tìm theo từ khóa: {}", e.getMessage());
            return null;
        }
    }

    private List<Scored> pgVectorScore(float[] q, String tag, Scope scope, AiProperties.Retrieval cfg) {
        // Lấy dư để còn chỗ cộng điểm ưu tiên cho đúng bài / đúng môn rồi mới cắt topK.
        Map<UUID, Double> sim = new HashMap<>();
        for (PgVectorStore.Hit h : pgVector.nearest(q, tag, scope, Math.max(1, cfg.getTopK()) * 4)) {
            if (h.similarity() >= cfg.getMinScore()) sim.put(h.chunkId(), h.similarity());
        }
        if (sim.isEmpty()) return List.of();
        return chunkRepository.findAllById(sim.keySet()).stream()
                .map(c -> new Scored(c, sim.get(c.getId()) + boost(c, scope)))
                .toList();
    }

    /**
     * Phạm vi: nếu biết bài hoặc môn thì chỉ lấy đoạn thuộc bài đó, môn đó, hoặc tài liệu chung;
     * nếu biết khối lớp thì loại tài liệu của khối khác (tài liệu không ghi khối vẫn được dùng).
     */
    static Specification<KnowledgeChunk> scopeSpec(Scope scope) {
        return (root, query, cb) -> {
            List<Predicate> and = new ArrayList<>();
            if (scope.lessonId() != null || scope.subjectId() != null) {
                List<Predicate> or = new ArrayList<>();
                if (scope.lessonId() != null) or.add(cb.equal(root.get("lessonId"), scope.lessonId()));
                if (scope.subjectId() != null) or.add(cb.equal(root.get("subjectId"), scope.subjectId()));
                or.add(cb.and(cb.isNull(root.get("lessonId")), cb.isNull(root.get("subjectId"))));
                and.add(cb.or(or.toArray(Predicate[]::new)));
            }
            if (scope.gradeLevel() != null) {
                and.add(cb.or(cb.isNull(root.get("gradeLevel")), cb.equal(root.get("gradeLevel"), scope.gradeLevel())));
            }
            return cb.and(and.toArray(Predicate[]::new));
        };
    }

    private static double boost(KnowledgeChunk c, Scope scope) {
        if (scope.lessonId() != null && scope.lessonId().equals(c.getLessonId())) return LESSON_BOOST;
        if (scope.subjectId() != null && scope.subjectId().equals(c.getSubjectId())) return SUBJECT_BOOST;
        return 0;
    }

    static List<Scored> keywordScore(String query, List<KnowledgeChunk> candidates, Scope scope) {
        // Mỗi từ của câu hỏi tính là một lần khớp, dù khớp dạng có dấu hay không dấu
        Map<String, String> qWords = new LinkedHashMap<>();
        for (String w : tokens(query)) qWords.putIfAbsent(plain(w), w);
        if (qWords.isEmpty()) return List.of();
        List<Scored> out = new ArrayList<>();
        for (KnowledgeChunk c : candidates) {
            Set<String> t = tokens(c.getContent());
            long hits = qWords.entrySet().stream()
                    .filter(e -> t.contains(e.getKey()) || t.contains(e.getValue()))
                    .count();
            double s = (double) hits / qWords.size();
            if (hits > 0 && s >= MIN_KEYWORD_SCORE) out.add(new Scored(c, s + boost(c, scope)));
        }
        return out;
    }

    private static final Set<String> STOPWORDS = Set.of(
            "là", "và", "của", "có", "không", "cho", "em", "thầy", "cô", "này", "đó", "thì", "mà", "với",
            "một", "các", "những", "được", "để", "trong", "khi", "gì", "sao", "nào", "hãy", "bạn", "ạ", "nhé",
            "the", "a", "an", "of", "to", "is", "and", "in", "what", "how");

    static Set<String> tokens(String text) {
        if (text == null) return Set.of();
        String lower = text.toLowerCase(Locale.ROOT);
        Set<String> out = new HashSet<>();
        for (String tok : lower.split("[^\\p{L}\\p{N}]+")) {
            if (tok.length() < 2 || STOPWORDS.contains(tok)) continue;
            out.add(tok);
            // Thêm dạng bỏ dấu để khớp cả khi học sinh gõ không dấu
            out.add(plain(tok));
        }
        return out;
    }

    static String plain(String token) {
        return Normalizer.normalize(token, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").replace('đ', 'd');
    }

    record Scored(KnowledgeChunk chunk, double score) {
    }
}
