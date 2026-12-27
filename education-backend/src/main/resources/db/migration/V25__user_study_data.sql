-- Dữ liệu ôn tập riêng của mỗi học sinh, do trình duyệt gửi lên để dùng chung trên mọi máy:
-- bài đã lưu, ghi chú và danh sách câu trắc nghiệm làm sai cần ôn lại. Một dòng JSON cho mỗi người.
CREATE TABLE user_study_data (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
