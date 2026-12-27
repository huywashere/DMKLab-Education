package com.example.learning.ai.repository;

import com.example.learning.ai.entity.ChatSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ChatSessionRepository extends JpaRepository<ChatSession, UUID> {

    List<ChatSession> findByUserIdAndSessionTypeOrderByCreatedAtDesc(UUID userId, String sessionType);

    List<ChatSession> findByUserIdOrderByCreatedAtAsc(UUID userId);

    Optional<ChatSession> findFirstByUserIdAndSessionTypeOrderByCreatedAtDesc(UUID userId, String sessionType);

    Optional<ChatSession> findByIdAndUserIdAndSessionType(UUID id, UUID userId, String sessionType);

    /**
     * Khóa theo người dùng trong phạm vi transaction hiện tại (PostgreSQL advisory lock),
     * để các request AI đồng thời của cùng một người không vượt hạn mức trong ngày.
     */
    @Query(value = "SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))) AS l", nativeQuery = true)
    Integer acquireUserChatLock(@Param("key") String key);
}
