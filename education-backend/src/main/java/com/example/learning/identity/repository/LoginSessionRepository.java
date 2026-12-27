package com.example.learning.identity.repository;

import com.example.learning.identity.entity.LoginSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface LoginSessionRepository extends JpaRepository<LoginSession, UUID> {

    List<LoginSession> findByUserIdAndRevokedAtIsNullAndExpiresAtAfterOrderByLastUsedAtDesc(UUID userId, Instant now);

    /** Xoay vòng có điều kiện: chỉ một yêu cầu thắng khi hai tab cùng làm mới bằng một token. */
    @Modifying(clearAutomatically = true)
    @Query("""
            UPDATE LoginSession s SET s.previousJti = s.currentJti, s.currentJti = :newJti, s.rotatedAt = :now,
                   s.lastUsedAt = :now, s.expiresAt = :expiresAt
            WHERE s.id = :id AND s.currentJti = :oldJti AND s.revokedAt IS NULL
            """)
    int rotate(@Param("id") UUID id, @Param("oldJti") UUID oldJti, @Param("newJti") UUID newJti,
               @Param("now") Instant now, @Param("expiresAt") Instant expiresAt);

    @Modifying
    @Query("DELETE FROM LoginSession s WHERE s.expiresAt < :cutoff OR s.revokedAt < :cutoff")
    int deleteOlderThan(@Param("cutoff") Instant cutoff);
}
