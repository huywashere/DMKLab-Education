-- ==============================================================================
-- V13: Bỏ index trùng lặp và thêm index cho tìm kiếm người dùng trong trang quản trị.
--
-- Mỗi index thừa làm chậm mọi lệnh INSERT/UPDATE (đặc biệt learning_progress được ghi
-- liên tục khi học sinh xem video) và tốn bộ nhớ đệm, mà không giúp truy vấn nào: các
-- cột của nó đã là phần đầu của một index khác (hoặc trùng hẳn với ràng buộc UNIQUE).
-- ==============================================================================

-- learning_progress: UNIQUE(user_id, lesson_id) đã tạo sẵn index (user_id, lesson_id).
DROP INDEX IF EXISTS idx_progress_user_lesson;   -- trùng hẳn với ràng buộc UNIQUE
DROP INDEX IF EXISTS idx_progress_user_id;       -- (user_id) là phần đầu của UNIQUE(user_id, lesson_id)

-- lessons / subjects: đã có (subject_id, display_order) và (grade_id, display_order).
DROP INDEX IF EXISTS idx_lessons_subject;
DROP INDEX IF EXISTS idx_subjects_grade;

-- quiz_questions: idx_quiz_questions_lesson_cover (lesson_id, display_order) INCLUDE (...) đã đủ.
DROP INDEX IF EXISTS idx_quiz_lesson;
DROP INDEX IF EXISTS idx_quiz_questions_lesson_order;

-- chat_messages: idx_chat_messages_session_cover (session_id, created_at) INCLUDE (...) đã đủ.
DROP INDEX IF EXISTS idx_chat_messages_session;
DROP INDEX IF EXISTS idx_chat_messages_session_time;

-- users: idx_users_auth_lookup (LOWER(email), is_active) đã có LOWER(email) ở đầu.
DROP INDEX IF EXISTS idx_users_email_lower;

-- user_relations: UNIQUE(parent_id, student_id) đã tạo sẵn index này.
DROP INDEX IF EXISTS idx_user_relations_parent_student;

-- audit_logs: B-tree idx_audit_logs_created_at phục vụ "50 bản ghi mới nhất"; BRIN trên cùng cột là thừa.
DROP INDEX IF EXISTS idx_audit_logs_brin_time;

-- Tìm người dùng trong trang quản trị: LOWER(cột) LIKE '%từ khóa%' cần index trigram trên đúng biểu thức.
DROP INDEX IF EXISTS idx_users_fullname_trgm;    -- index cũ trên full_name (không viết thường) không khớp truy vấn
CREATE INDEX IF NOT EXISTS idx_users_fullname_lower_trgm ON users USING gin (LOWER(full_name) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_users_username_lower_trgm ON users USING gin (LOWER(username) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_users_email_lower_trgm ON users USING gin (LOWER(email) gin_trgm_ops);

-- Danh sách người dùng sắp theo ngày tạo mới nhất.
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users (created_at DESC);

-- Cập nhật thống kê để planner chọn đúng index ngay sau khi đổi.
ANALYZE users;
ANALYZE learning_progress;
ANALYZE chat_messages;
ANALYZE quiz_questions;
