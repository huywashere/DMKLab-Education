package com.example.learning.ai.knowledge;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface KnowledgeChunkRepository extends JpaRepository<KnowledgeChunk, UUID>, JpaSpecificationExecutor<KnowledgeChunk> {

    List<KnowledgeChunk> findByDocumentIdOrderByChunkIndexAsc(UUID documentId);

    /** Đoạn chưa có vector hoặc vector tạo bằng model khác model hiện tại. */
    List<KnowledgeChunk> findByEmbeddingIsNullOrEmbeddingModelNot(String embeddingModel, Pageable page);

    long countByDocumentIdAndEmbeddingIsNotNull(UUID documentId);

    @Modifying
    @Query("DELETE FROM KnowledgeChunk c WHERE c.documentId = :documentId")
    void deleteByDocumentId(@Param("documentId") UUID documentId);
}
