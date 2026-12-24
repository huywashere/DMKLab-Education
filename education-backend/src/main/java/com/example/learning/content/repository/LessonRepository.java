package com.example.learning.content.repository;

import com.example.learning.content.entity.Lesson;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface LessonRepository extends JpaRepository<Lesson, UUID> {

    List<Lesson> findBySubjectIdAndPublishedTrueOrderByDisplayOrderAsc(UUID subjectId);

    default List<Lesson> findRecentPublished() {
        return findTop12ByPublishedTrueOrderByCreatedAtDesc();
    }

    List<Lesson> findTop12ByPublishedTrueOrderByCreatedAtDesc();

    long countByPublishedTrue();

    @Query("SELECT l FROM Lesson l JOIN FETCH l.subject s JOIN FETCH s.grade WHERE l.published = true")
    List<Lesson> findPublishedWithSubjectAndGrade();

    /** Mọi bài học (kể cả chưa xuất bản) kèm môn và lớp, cho ô chọn bài học trong trang quản trị. */
    @Query("SELECT l FROM Lesson l JOIN FETCH l.subject s JOIN FETCH s.grade g "
            + "ORDER BY g.displayOrder, s.displayOrder, l.displayOrder")
    List<Lesson> findAllWithSubjectAndGradeOrdered();

    @Query("SELECT l FROM Lesson l JOIN FETCH l.subject s JOIN FETCH s.grade WHERE l.id = :id")
    Optional<Lesson> findWithSubjectAndGradeById(@Param("id") UUID id);
}
