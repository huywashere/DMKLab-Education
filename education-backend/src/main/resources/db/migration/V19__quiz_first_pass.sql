-- Thời điểm học sinh đạt quiz của bài lần đầu. Điểm năng lượng của quiz chỉ cộng khi cột này còn NULL,
-- nên nộp lại cùng một bài không cộng thêm điểm.
ALTER TABLE learning_progress ADD COLUMN quiz_passed_at TIMESTAMPTZ;

-- Bài đã đạt quiz trước bản sửa này coi như đã nhận điểm (không thể tách với hoàn thành video, chọn cách an toàn).
UPDATE learning_progress SET quiz_passed_at = COALESCE(completed_at, last_accessed_at, now())
WHERE mastery_level = 'MASTERED';
