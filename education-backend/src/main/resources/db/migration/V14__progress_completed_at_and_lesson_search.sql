-- ==============================================================================
-- V14: Thời điểm hoàn thành bài học + tìm kiếm bài học không phân biệt hoa thường.
-- ==============================================================================

-- Thống kê "bài hoàn thành trong tuần" cần biết lúc hoàn thành, không phải lúc mở bài gần nhất.
ALTER TABLE learning_progress ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

-- Dữ liệu cũ không có thời điểm hoàn thành: dùng lần truy cập cuối làm ước lượng.
UPDATE learning_progress
SET completed_at = last_accessed_at
WHERE is_completed = TRUE AND completed_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_progress_user_completed_at
    ON learning_progress (user_id, completed_at DESC)
    WHERE completed_at IS NOT NULL;

-- Ô tìm kiếm trên Header: LOWER(title) LIKE '%từ khóa%'.
DROP INDEX IF EXISTS idx_lessons_title_trgm;
CREATE INDEX IF NOT EXISTS idx_lessons_title_lower_trgm ON lessons USING gin (LOWER(title) gin_trgm_ops);
