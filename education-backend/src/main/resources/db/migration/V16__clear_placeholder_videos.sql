-- Dữ liệu mẫu V2 gắn một video YouTube giữ chỗ (không liên quan bài học) cho các bài đầu tiên.
-- Xoá link đó để phòng học hiện "chưa có video" cho đến khi admin gắn video thật.
UPDATE lessons SET video_url = NULL WHERE video_url LIKE '%dQw4w9WgXcQ%';
