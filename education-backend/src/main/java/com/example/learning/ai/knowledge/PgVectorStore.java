package com.example.learning.ai.knowledge;

import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Lưu và tìm vector bằng pgvector (cột embedding_vec, chỉ mục HNSW) nếu cơ sở dữ liệu có, xem V23.
 * Không có thì {@link #enabled()} trả false và gia sư so sánh vector trong bộ nhớ như cũ.
 */
@Slf4j
@Component
public class PgVectorStore {

    /** Số chiều cột embedding_vec. Vector khác số chiều này không được ghi vào cột. */
    public static final int DIMENSIONS = 768;

    public record Hit(UUID chunkId, double similarity) {
    }

    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private volatile Boolean enabled;

    public PgVectorStore(JdbcTemplate jdbc, PlatformTransactionManager transactionManager) {
        this.jdbc = jdbc;
        this.tx = new TransactionTemplate(transactionManager);
    }

    public boolean enabled() {
        Boolean e = enabled;
        if (e == null) {
            try {
                Integer n = jdbc.queryForObject("SELECT count(*) FROM information_schema.columns "
                        + "WHERE table_name = 'knowledge_chunks' AND column_name = 'embedding_vec'", Integer.class);
                e = n != null && n > 0;
            } catch (DataAccessException ex) {
                e = false;
            }
            enabled = e;
            log.info("[KNOWLEDGE] Tìm theo nghĩa bằng {}", e ? "pgvector" : "so sánh trong bộ nhớ (chưa có pgvector)");
        }
        return e;
    }

    /** Ghi vector của các đoạn (đã có trong bảng) vào cột pgvector. Gọi trong cùng transaction với lúc lưu đoạn. */
    public void save(List<KnowledgeChunk> chunks) {
        if (!enabled()) return;
        List<Object[]> rows = new ArrayList<>();
        for (KnowledgeChunk c : chunks) {
            if (c.getId() == null || c.getEmbedding() == null) continue;
            float[] v = VectorCodec.decode(c.getEmbedding());
            if (v.length == DIMENSIONS) rows.add(new Object[]{literal(v), c.getId()});
        }
        if (!rows.isEmpty()) {
            jdbc.batchUpdate("UPDATE knowledge_chunks SET embedding_vec = CAST(? AS vector) WHERE id = ?", rows);
        }
    }

    /** Các đoạn gần nghĩa nhất với câu hỏi, trong phạm vi chủ đề (cùng quy tắc với KnowledgeRetriever.scopeSpec). */
    public List<Hit> nearest(float[] query, String embeddingTag, KnowledgeRetriever.Scope scope, int limit) {
        if (query.length != DIMENSIONS) return List.of();
        String q = literal(query);
        StringBuilder sql = new StringBuilder("SELECT id, 1 - (embedding_vec <=> CAST(? AS vector)) AS sim FROM knowledge_chunks "
                + "WHERE embedding_vec IS NOT NULL AND embedding_model = ?");
        List<Object> args = new ArrayList<>(List.of(q, embeddingTag));
        if (scope.lessonId() != null || scope.subjectId() != null) {
            sql.append(" AND ((lesson_id IS NULL AND subject_id IS NULL)");
            if (scope.lessonId() != null) { sql.append(" OR lesson_id = ?"); args.add(scope.lessonId()); }
            if (scope.subjectId() != null) { sql.append(" OR subject_id = ?"); args.add(scope.subjectId()); }
            sql.append(")");
        }
        if (scope.gradeLevel() != null) {
            sql.append(" AND (grade_level IS NULL OR grade_level = ?)");
            args.add(scope.gradeLevel());
        }
        sql.append(" ORDER BY embedding_vec <=> CAST(? AS vector) LIMIT ?");
        args.add(q);
        args.add(limit);
        return tx.execute(status -> {
            // Chỉ mục HNSW lọc phạm vi SAU khi lấy ứng viên: lấy rộng hơn mặc định (40) để không hụt kết quả.
            jdbc.execute("SET LOCAL hnsw.ef_search = 200");
            return jdbc.query(sql.toString(),
                    (rs, i) -> new Hit(rs.getObject("id", UUID.class), rs.getDouble("sim")), args.toArray());
        });
    }

    static String literal(float[] v) {
        StringBuilder sb = new StringBuilder(v.length * 10).append('[');
        for (int i = 0; i < v.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(v[i]);
        }
        return sb.append(']').toString();
    }
}
