-- Heartbeat tiến độ (mỗi 12 giây khi học sinh xem video) cập nhật position_seconds và last_accessed_at.
-- Khi một cột bị cập nhật nằm trong bất kỳ index nào, PostgreSQL không thể cập nhật "HOT" (tại chỗ) và
-- phải ghi thêm một mục vào MỌI index của bảng. Trước migration này learning_progress có 8 index, 3 trong
-- số đó chứa last_accessed_at/position_seconds, nên mỗi heartbeat ghi lại cả 8 index (đo được 0% HOT).
-- Sau migration còn 4: khóa chính, unique (user_id, lesson_id), (user_id, completed_at), (lesson_id, is_completed).
--
-- Các truy vấn theo một học sinh (bài học dở gần nhất, đếm bài hoàn thành, danh sách tiến độ) chỉ duyệt
-- tối đa vài trăm dòng của học sinh đó, đã được khóa unique (user_id, lesson_id) phục vụ qua tiền tố
-- user_id. Vì vậy bỏ các index thừa dưới đây; không còn index nào chứa cột bị heartbeat cập nhật.

DROP INDEX IF EXISTS idx_progress_user_lesson_cover;   -- trùng khóa unique (user_id, lesson_id), INCLUDE các cột bị cập nhật
DROP INDEX IF EXISTS idx_progress_last_accessed;       -- (user_id, last_accessed_at): chặn HOT
DROP INDEX IF EXISTS idx_progress_active_incomplete;   -- (user_id, last_accessed_at) WHERE NOT completed: chặn HOT
DROP INDEX IF EXISTS idx_progress_completed;           -- (user_id, is_completed): tiền tố user_id của khóa unique đã đủ
-- Giữ idx_progress_lesson_completed (lesson_id, is_completed): là index duy nhất cho khóa ngoại lesson_id
-- (ON DELETE CASCADE khi xóa bài học); is_completed chỉ đổi một lần nên không cản HOT của heartbeat.

-- Chừa 15% chỗ trống mỗi trang để bản ghi mới của cập nhật HOT nằm cùng trang với bản cũ.
-- (Áp dụng cho các trang được ghi từ nay; trang cũ được sắp lại dần khi autovacuum chạy.)
ALTER TABLE learning_progress SET (fillfactor = 85);

-- Khóa ngoại chưa có index: xóa người dùng (ON DELETE) sẽ phải quét toàn bảng ai_usage_log,
-- bảng tăng nhanh nhất vì mỗi câu hỏi AI ghi một dòng. Index này cũng phục vụ thống kê chi phí theo người dùng.
CREATE INDEX IF NOT EXISTS idx_ai_usage_user_created ON ai_usage_log (user_id, created_at DESC);
