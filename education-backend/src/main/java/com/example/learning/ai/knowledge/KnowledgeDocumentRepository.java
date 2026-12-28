package com.example.learning.ai.knowledge;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface KnowledgeDocumentRepository extends JpaRepository<KnowledgeDocument, UUID> {

    List<KnowledgeDocument> findAllByOrderByCreatedAtDesc();

    Optional<KnowledgeDocument> findFirstByLessonIdAndSourceType(UUID lessonId, String sourceType);

    boolean existsBySourceRef(String sourceRef);

    Optional<KnowledgeDocument> findFirstBySourceRef(String sourceRef);

    @Query("SELECT d.lessonId FROM KnowledgeDocument d WHERE d.sourceType = :sourceType AND d.lessonId IS NOT NULL")
    Set<UUID> findLessonIdsBySourceType(@Param("sourceType") String sourceType);
}
