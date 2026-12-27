-- Tìm theo nghĩa bằng pgvector để gia sư tra được cả kho sách lớn (hàng chục nghìn đoạn) mà không tải hết vector vào bộ nhớ.
-- Image pgvector/pgvector trong docker-compose có sẵn extension. Postgres không có pgvector thì bỏ qua:
-- backend tự nhận ra (không có cột embedding_vec) và so sánh vector trong bộ nhớ như cũ.
-- shortcut: cài pgvector SAU khi migration này đã chạy thì phải tự chạy lại 3 lệnh bên dưới bằng tay.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'vector') THEN
        CREATE EXTENSION IF NOT EXISTS vector;
        ALTER TABLE knowledge_chunks ADD COLUMN IF NOT EXISTS embedding_vec vector(768);
        CREATE INDEX IF NOT EXISTS ix_knowledge_chunks_embedding_vec
            ON knowledge_chunks USING hnsw (embedding_vec vector_cosine_ops);
    END IF;
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'Không có quyền tạo extension vector, bỏ qua pgvector.';
END $$;
