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

    @Query("SELECT COALESCE(MAX(l.displayOrder), 0) FROM Lesson l WHERE l.subject.id = :subjectId")
    int findMaxDisplayOrderBySubjectId(@Param("subjectId") UUID subjectId);

    @Query("SELECT l FROM Lesson l JOIN FETCH l.subject s JOIN FETCH s.grade WHERE l.id = :id")
    Optional<Lesson> findWithSubjectAndGradeById(@Param("id") UUID id);

    /**
     * Tìm bài đã xuất bản theo tiêu đề hoặc tên môn, không phân biệt dấu: translate() đổi chữ có dấu
     * (from → to) rồi so với pattern đã bỏ dấu và viết thường.
     * shortcut: translate() làm index trigram V14 không dùng được (quét cả bảng bài đã xuất bản);
     * đủ nhanh với vài nghìn bài, nhiều hơn thì thêm cột tiêu đề đã bỏ dấu có index.
     */
    @Query("SELECT l FROM Lesson l JOIN FETCH l.subject s JOIN FETCH s.grade g "
            + "WHERE l.published = true AND (LOWER(FUNCTION('translate', l.title, :from, :to)) LIKE :pattern "
            + "OR LOWER(FUNCTION('translate', s.name, :from, :to)) LIKE :pattern) "
            + "ORDER BY g.displayOrder, s.displayOrder, l.displayOrder")
    List<Lesson> searchPublished(@Param("pattern") String pattern, @Param("from") String from, @Param("to") String to,
                                 org.springframework.data.domain.Pageable page);

    @Query("SELECT l FROM Lesson l JOIN FETCH l.subject s JOIN FETCH s.grade "
            + "WHERE l.published = true ORDER BY l.createdAt DESC")
    List<Lesson> findLatestPublished(org.springframework.data.domain.Pageable page);

    @Query("SELECT l FROM Lesson l JOIN FETCH l.subject s JOIN FETCH s.grade "
            + "WHERE l.published = true AND s.id = :subjectId ORDER BY l.displayOrder")
    List<Lesson> findPublishedBySubjectWithGrade(@Param("subjectId") UUID subjectId);

    @Query("SELECT l FROM Lesson l JOIN FETCH l.subject s JOIN FETCH s.grade g "
            + "WHERE l.published = true AND g.code = :gradeCode ORDER BY s.displayOrder, l.displayOrder")
    List<Lesson> findPublishedByGradeCode(@Param("gradeCode") String gradeCode);

    /** Các bài đang phát một trong những URL này (để gỡ video khi xoá tệp gốc). */
    List<Lesson> findByVideoUrlIn(java.util.Collection<String> videoUrls);
}
