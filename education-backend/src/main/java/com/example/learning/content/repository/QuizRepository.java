package com.example.learning.content.repository;

import com.example.learning.content.entity.QuizQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface QuizRepository extends JpaRepository<QuizQuestion, UUID> {
    /** Mọi câu hỏi của bài, kể cả bài nháp: chỉ dùng cho trang admin. */
    List<QuizQuestion> findByLessonIdOrderByDisplayOrderAsc(UUID lessonId);

    /** Câu hỏi của bài đã xuất bản (đường công khai và chấm bài); bài nháp trả danh sách rỗng. */
    List<QuizQuestion> findByLessonIdAndLessonPublishedTrueOrderByDisplayOrderAsc(UUID lessonId);
}
