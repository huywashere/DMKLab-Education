package com.example.learning.identity.service;

import com.example.learning.audit.service.AuditService;
import com.example.learning.identity.entity.LoginSession;
import com.example.learning.identity.entity.User;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.identity.repository.LoginSessionRepository;
import com.example.learning.identity.repository.UserRepository;
import com.example.learning.platform.security.JwtBlacklistService;
import com.example.learning.platform.security.JwtTokenProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class SessionServiceTest {
    private final LoginSessionRepository repository = mock(LoginSessionRepository.class);
    private final UserRepository userRepository = mock(UserRepository.class);
    private final JwtBlacklistService blacklist = mock(JwtBlacklistService.class);
    private final AuditService audit = mock(AuditService.class);
    private final JwtTokenProvider tokens = new JwtTokenProvider("x".repeat(64), 1_800_000);
    private final SessionService service = new SessionService(repository, userRepository, tokens, blacklist, audit);

    /** Bảng auth_sessions giả trong bộ nhớ, đủ cho save/findById/rotate. */
    private final Map<UUID, LoginSession> table = new HashMap<>();
    private User user;

    @BeforeEach
    void setUp() {
        user = User.builder().id(UUID.randomUUID()).username("hs1").email("hs1@example.com").role(UserRole.STUDENT).active(true).build();
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        when(repository.save(any())).thenAnswer(inv -> { LoginSession s = inv.getArgument(0); table.put(s.getId(), s); return s; });
        when(repository.findById(any())).thenAnswer(inv -> Optional.ofNullable(table.get(inv.<UUID>getArgument(0))));
        when(repository.rotate(any(), any(), any(), any(), any())).thenAnswer(inv -> {
            LoginSession s = table.get(inv.<UUID>getArgument(0));
            if (s == null || s.getRevokedAt() != null || !s.getCurrentJti().equals(inv.getArgument(1))) return 0;
            s.setPreviousJti(s.getCurrentJti());
            s.setCurrentJti(inv.getArgument(2));
            s.setRotatedAt(inv.getArgument(3));
            return 1;
        });
    }

    @Test
    void refreshRotatesAndOldTokenStopsWorkingAfterGrace() {
        SessionService.Issued first = service.start(user, "Chrome");
        SessionService.Issued second = service.refresh(first.refreshToken());
        assertNotNull(second, "Token hiện tại đổi được cặp token mới");
        assertEquals(first.sessionId(), second.sessionId());
        assertNotEquals(first.refreshToken(), second.refreshToken());

        // Hai tab làm mới cùng lúc: token vừa bị thay vẫn được nhận trong khoảng ân hạn.
        assertNotNull(service.refresh(first.refreshToken()));

        // Hết ân hạn: token cũ bị dùng lại = bị đánh cắp -> thu hồi cả phiên.
        table.get(first.sessionId()).setRotatedAt(Instant.now().minus(SessionService.REUSE_GRACE).minusSeconds(1));
        assertNull(service.refresh(first.refreshToken()));
        assertNotNull(table.get(first.sessionId()).getRevokedAt());
        verify(audit).logAction(eq(user.getId()), eq("REFRESH_TOKEN_REUSE"), any(), any(), any(), any());
        verify(blacklist).blacklistToken(eq("sid:" + first.sessionId()), anyLong());

        // Phiên đã thu hồi: cả token mới nhất cũng không làm mới được nữa.
        assertNull(service.refresh(second.refreshToken()));
    }

    @Test
    void rejectsAccessTokensForeignSessionsAndDisabledAccounts() {
        SessionService.Issued issued = service.start(user, "Chrome");
        assertNull(service.refresh(issued.accessToken()), "Access token không dùng để làm mới");
        assertNull(service.refresh(null));

        user.setActive(false);
        assertNull(service.refresh(issued.refreshToken()), "Tài khoản bị khoá");
    }

    @Test
    void revokeOwnedOnlyTouchesTheOwnersSession() {
        SessionService.Issued issued = service.start(user, "Chrome");
        assertFalse(service.revokeOwned(UUID.randomUUID(), issued.sessionId()), "Người khác không đăng xuất được thiết bị của mình");
        assertNull(table.get(issued.sessionId()).getRevokedAt());
        assertTrue(service.revokeOwned(user.getId(), issued.sessionId()));
        assertNotNull(table.get(issued.sessionId()).getRevokedAt());
    }
}
