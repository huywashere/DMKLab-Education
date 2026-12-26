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
}
