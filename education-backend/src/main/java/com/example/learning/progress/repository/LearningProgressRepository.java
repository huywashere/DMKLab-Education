package com.example.learning.progress.repository;

import com.example.learning.progress.entity.LearningProgress;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface LearningProgressRepository extends JpaRepository<LearningProgress, UUID> {

    Optional<LearningProgress> findByUserIdAndLessonId(UUID userId, UUID lessonId);

    List<LearningProgress> findByUserId(UUID userId);

    long countByUserIdAndIsCompletedTrue(UUID userId);

    long countByIsCompletedTrue();

    List<LearningProgress> findByUserIdAndLessonIdIn(UUID userId, java.util.Collection<UUID> lessonIds);

    /** Bài đang học dở gần nhất (để "Học tiếp"). */
    Optional<LearningProgress> findFirstByUserIdAndIsCompletedFalseOrderByLastAccessedAtDesc(UUID userId);

    Optional<LearningProgress> findFirstByUserIdOrderByLastAccessedAtDesc(UUID userId);

    long countByUserIdAndCompletedAtAfter(UUID userId, java.time.Instant since);

    /** Đánh dấu đạt quiz lần đầu. Trả 1 nếu đây là lần đạt đầu tiên, 0 nếu đã đạt trước đó (khoá dòng nên không cộng điểm 2 lần). */
    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true)
    @org.springframework.data.jpa.repository.Query("UPDATE LearningProgress p SET p.masteryLevel = :level, p.isCompleted = true, "
            + "p.completedAt = COALESCE(p.completedAt, :now), p.quizPassedAt = :now "
            + "WHERE p.userId = :userId AND p.lessonId = :lessonId AND p.quizPassedAt IS NULL")
    int markQuizPassedFirstTime(@org.springframework.data.repository.query.Param("userId") UUID userId,
                                @org.springframework.data.repository.query.Param("lessonId") UUID lessonId,
                                @org.springframework.data.repository.query.Param("level") String level,
                                @org.springframework.data.repository.query.Param("now") java.time.Instant now);

    /** Đánh dấu xem xong video. Trả 1 chỉ cho request đầu tiên (dòng bị khoá), nên điểm không cộng 2 lần. */
    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true)
    @org.springframework.data.jpa.repository.Query("UPDATE LearningProgress p SET p.isCompleted = true, p.masteryLevel = 'PROFICIENT', "
            + "p.completedAt = COALESCE(p.completedAt, :now) "
            + "WHERE p.userId = :userId AND p.lessonId = :lessonId AND p.isCompleted = false")
    int markVideoCompletedFirstTime(@org.springframework.data.repository.query.Param("userId") UUID userId,
                                    @org.springframework.data.repository.query.Param("lessonId") UUID lessonId,
                                    @org.springframework.data.repository.query.Param("now") java.time.Instant now);
}
