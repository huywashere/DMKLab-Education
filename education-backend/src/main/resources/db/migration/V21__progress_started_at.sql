-- Thời điểm em mở bài lần đầu, do server ghi. Điểm hoàn thành video chỉ cộng khi em đã ở trên bài
-- đủ lâu so với thời lượng video trong DB, nên trình duyệt không tự khai "đã xem xong" được.
-- Dòng cũ để NULL: lần cập nhật kế tiếp sẽ ghi now() và bắt đầu đo từ đó.
ALTER TABLE learning_progress ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;
