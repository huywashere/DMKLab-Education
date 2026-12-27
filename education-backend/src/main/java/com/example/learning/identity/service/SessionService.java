package com.example.learning.identity.service;

import com.example.learning.audit.service.AuditService;
import com.example.learning.identity.entity.LoginSession;
import com.example.learning.identity.entity.User;
import com.example.learning.identity.repository.LoginSessionRepository;
import com.example.learning.identity.repository.UserRepository;
import com.example.learning.platform.security.ClientIp;
import com.example.learning.platform.security.JwtBlacklistService;
import com.example.learning.platform.security.JwtTokenProvider;
import io.jsonwebtoken.Claims;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Phiên đăng nhập theo thiết bị. Refresh token xoay vòng: mỗi lần làm mới, token cũ hết hiệu lực.
 * Token cũ bị dùng lại (ngoài khoảng ân hạn) nghĩa là đã lộ: thu hồi cả phiên.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SessionService {

    /** shortcut: hai tab làm mới cùng lúc bằng một token trong 30 giây vẫn được chấp nhận; kẻ lấy được token cũ cũng có 30 giây đó. */
    static final Duration REUSE_GRACE = Duration.ofSeconds(30);
    private static final Duration SESSION_TTL = Duration.ofMillis(JwtTokenProvider.REFRESH_TOKEN_TTL_MS);
    private static final String SID_PREFIX = "sid:";

    private final LoginSessionRepository sessionRepository;
    private final UserRepository userRepository;
    private final JwtTokenProvider tokenProvider;
    private final JwtBlacklistService blacklistService;
    private final AuditService auditService;

    public record Issued(User user, UUID sessionId, String accessToken, String refreshToken) {}

    /** Mở phiên mới sau khi đăng nhập / đăng ký / SSO thành công. */
    @Transactional
    public Issued start(User user, String userAgent) {
        Instant now = Instant.now();
        LoginSession session = sessionRepository.save(LoginSession.builder()
                .id(UUID.randomUUID())
                .userId(user.getId())
                .currentJti(UUID.randomUUID())
                .userAgent(userAgent != null && userAgent.length() > 255 ? userAgent.substring(0, 255) : userAgent)
                .ipAddress(ClientIp.current())
                .createdAt(now)
                .lastUsedAt(now)
                .expiresAt(now.plus(SESSION_TTL))
                .build());
        return issue(user, session.getId(), session.getCurrentJti());
    }

    /** Đổi refresh token lấy cặp token mới; null nếu token không còn hiệu lực. */
    @Transactional
    public Issued refresh(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()
                || !tokenProvider.validateToken(refreshToken) || !tokenProvider.isRefreshToken(refreshToken)) {
            return null;
        }
        Claims claims = tokenProvider.getClaimsFromToken(refreshToken);
        UUID userId = UUID.fromString(claims.getSubject());
        UUID sid = parse(claims.get("sid", String.class));
        UUID jti = parse(claims.getId());
        // Token cấp trước khi có phiên đăng nhập: không xoay vòng được, người dùng đăng nhập lại.
        if (sid == null || jti == null) return null;
        long issuedAt = claims.getIssuedAt() != null ? claims.getIssuedAt().getTime() / 1000 : 0;
        if (blacklistService.isTokenRevoked(refreshToken, userId, issuedAt)) return null;

        Instant now = Instant.now();
        LoginSession session = sessionRepository.findById(sid).orElse(null);
        if (session == null || !session.getUserId().equals(userId)
                || session.getRevokedAt() != null || session.getExpiresAt().isBefore(now)) {
            return null;
        }
        User user = userRepository.findById(userId).filter(User::isActive).orElse(null);
        if (user == null) return null;

        if (jti.equals(session.getCurrentJti())) {
            UUID newJti = UUID.randomUUID();
            if (sessionRepository.rotate(sid, jti, newJti, now, now.plus(SESSION_TTL)) == 1) {
                return issue(user, sid, newJti);
            }
            // Yêu cầu khác vừa xoay vòng trước: đọc lại và xử lý như token vừa bị thay.
            session = sessionRepository.findById(sid).orElse(null);
            if (session == null || session.getRevokedAt() != null) return null;
        }

        if (jti.equals(session.getPreviousJti()) && session.getRotatedAt() != null
                && session.getRotatedAt().isAfter(now.minus(REUSE_GRACE))) {
            return issue(user, sid, session.getCurrentJti());
        }

        log.warn("[AUTH] Refresh token cũ bị dùng lại, thu hồi phiên {} của người dùng {}", sid, userId);
        revoke(session);
        auditService.logAction(userId, "REFRESH_TOKEN_REUSE", "AUTH_SESSION", sid.toString(),
                "Refresh token đã thay bị dùng lại: có thể bị đánh cắp, phiên đã bị thu hồi", ClientIp.current());
        return null;
    }

    @Transactional(readOnly = true)
    public List<LoginSession> activeSessions(UUID userId) {
        return sessionRepository.findByUserIdAndRevokedAtIsNullAndExpiresAtAfterOrderByLastUsedAtDesc(userId, Instant.now());
    }

    /** Thu hồi một phiên của chính người dùng; false nếu phiên không thuộc về họ. */
    @Transactional
    public boolean revokeOwned(UUID userId, UUID sessionId) {
        LoginSession session = sessionRepository.findById(sessionId).orElse(null);
        if (session == null || !session.getUserId().equals(userId)) return false;
        if (session.getRevokedAt() == null) revoke(session);
        return true;
    }

    /** Thu hồi mọi phiên của người dùng trừ keepSessionId (null = thu hồi tất cả). */
    @Transactional
    public int revokeAll(UUID userId, UUID keepSessionId) {
        int count = 0;
        for (LoginSession session : activeSessions(userId)) {
            if (session.getId().equals(keepSessionId)) continue;
            revoke(session);
            count++;
        }
        return count;
    }

    @Scheduled(fixedRate = 6 * 60 * 60 * 1000) // 6 giờ
    @Transactional
    public void deleteOldSessions() {
        int deleted = sessionRepository.deleteOlderThan(Instant.now().minus(Duration.ofDays(30)));
        if (deleted > 0) log.info("[AUTH] Đã xoá {} phiên đăng nhập cũ", deleted);
    }

    private void revoke(LoginSession session) {
        Instant now = Instant.now();
        session.setRevokedAt(now);
        sessionRepository.save(session);
        // Chặn access token còn hạn của phiên này cho tới khi nó tự hết hạn.
        blacklistService.blacklistToken(SID_PREFIX + session.getId(),
                now.getEpochSecond() + tokenProvider.getExpirationMs() / 1000 + 60);
    }

    private Issued issue(User user, UUID sid, UUID jti) {
        return new Issued(user, sid, tokenProvider.generateToken(user, sid), tokenProvider.generateRefreshToken(user, sid, jti));
    }

    private static UUID parse(String value) {
        try {
            return value != null ? UUID.fromString(value) : null;
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
