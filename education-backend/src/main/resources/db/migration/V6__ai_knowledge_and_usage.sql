-- Nhật ký sử dụng OpenAI (chat + embeddings) để tính chi phí thật và trần ngân sách tháng
CREATE TABLE ai_usage_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    kind VARCHAR(20) NOT NULL,              -- CHAT, EMBEDDING
    model VARCHAR(100) NOT NULL,
    prompt_tokens INT NOT NULL DEFAULT 0,
    completion_tokens INT NOT NULL DEFAULT 0,
    cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_ai_usage_created ON ai_usage_log(created_at);

-- Kho tri thức cho gia sư AI (RAG): tài liệu tải lên và nội dung bài học
CREATE TABLE knowledge_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(200) NOT NULL,
    source_type VARCHAR(20) NOT NULL,       -- UPLOAD, LESSON
    original_filename VARCHAR(255),
    lesson_id UUID REFERENCES lessons(id) ON DELETE CASCADE,
    subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
    grade_level INT,
    char_count INT NOT NULL DEFAULT 0,
    chunk_count INT NOT NULL DEFAULT 0,
    embedded_chunk_count INT NOT NULL DEFAULT 0,
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX ux_knowledge_lesson_source ON knowledge_documents(lesson_id) WHERE source_type = 'LESSON';

-- Phạm vi chủ đề (môn, bài, khối) được chép xuống từng đoạn để lọc nhanh khi tìm kiếm.
-- embedding: vector float32 little-endian (OpenAI embeddings), NULL nếu chưa vector hóa.
CREATE TABLE knowledge_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
    chunk_index INT NOT NULL,
    content TEXT NOT NULL,
    embedding BYTEA,
    embedding_model VARCHAR(100),
    lesson_id UUID,
    subject_id UUID,
    grade_level INT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_knowledge_chunks_document ON knowledge_chunks(document_id);
CREATE INDEX idx_knowledge_chunks_subject ON knowledge_chunks(subject_id);
CREATE INDEX idx_knowledge_chunks_lesson ON knowledge_chunks(lesson_id);
CREATE INDEX idx_knowledge_chunks_grade ON knowledge_chunks(grade_level);
