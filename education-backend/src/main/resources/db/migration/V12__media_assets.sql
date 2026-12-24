-- Danh sách tệp đã tải lên kho lưu trữ (Cloudinary/R2) và bài học mà video được gắn vào.
-- URL phát được backend tự tính từ storage_key, không nhận URL do trình duyệt gửi lên.
CREATE TABLE media_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    storage_key VARCHAR(512) NOT NULL UNIQUE,
    provider VARCHAR(60) NOT NULL,
    category VARCHAR(20) NOT NULL,          -- VIDEO, IMAGE, DOCUMENT
    original_filename VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL,
    url VARCHAR(1024) NOT NULL,
    hls_url VARCHAR(1024),
    duration_seconds INT,
    lesson_id UUID REFERENCES lessons(id) ON DELETE SET NULL,
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_media_assets_created ON media_assets(created_at DESC);
CREATE INDEX idx_media_assets_lesson ON media_assets(lesson_id) WHERE lesson_id IS NOT NULL;
