-- Bài viết blog do admin soạn trong trang quản trị; trang Bài viết và trang chủ chỉ đọc bài PUBLISHED.
-- content là văn bản thuần, đoạn cách nhau bằng một dòng trống; giao diện hiển thị dạng chữ nên không chèn được HTML.
CREATE TABLE articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(160) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    excerpt VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,
    category VARCHAR(20) NOT NULL,                -- math, ai, skills, parents
    cover_url VARCHAR(500),
    author_name VARCHAR(100) NOT NULL,
    read_minutes INTEGER NOT NULL DEFAULT 1,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',  -- DRAFT, PUBLISHED
    published_at TIMESTAMP WITH TIME ZONE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_articles_published ON articles(published_at DESC) WHERE status = 'PUBLISHED';
CREATE INDEX idx_articles_created_by ON articles(created_by);
