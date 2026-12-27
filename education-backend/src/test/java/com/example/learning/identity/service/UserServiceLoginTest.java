package com.example.learning.identity.service;

import com.example.learning.identity.entity.User;
import com.example.learning.identity.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class UserServiceLoginTest {
    private final UserRepository repository = mock(UserRepository.class);
    private final BCryptPasswordEncoder encoder = mock(BCryptPasswordEncoder.class);
    private final UserService service = new UserService(repository, encoder,
            mock(com.example.learning.platform.email.EmailService.class),
            new com.example.learning.platform.security.ShortLivedStore(),
            new com.example.learning.platform.security.OneTimeCodeService(new com.example.learning.platform.security.ShortLivedStore()));

    @AfterEach
    void clearRequest() {
        RequestContextHolder.resetRequestAttributes();
    }

    private void fromIp(String ip) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr(ip);
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }

    private User student() {
        User user = User.builder().username("hs1").email("hs1@example.com").passwordHash("hash").active(true).build();
        when(repository.findByEmail("hs1@example.com")).thenReturn(Optional.of(user));
        when(encoder.matches("dung-mat-khau", "hash")).thenReturn(true);
        return user;
    }

    @Test
    void unknownAccountAndWrongPasswordGiveTheSameMessage() {
        student();
        when(repository.findByEmail("khong-co@example.com")).thenReturn(Optional.empty());
        when(repository.findByUsername("khong-co@example.com")).thenReturn(Optional.empty());
        fromIp("10.0.0.1");

        String unknown = assertThrows(RuntimeException.class, () -> service.authenticate("khong-co@example.com", "x")).getMessage();
        String wrong = assertThrows(RuntimeException.class, () -> service.authenticate("hs1@example.com", "sai")).getMessage();
        assertEquals(UserService.BAD_CREDENTIALS, unknown);
        assertEquals(unknown, wrong);
    }

    @Test
    void wrongPasswordsFromOneIpDoNotLockTheOwnerOnAnotherIp() {
        User user = student();
        fromIp("10.0.0.66");
        for (int i = 0; i < 5; i++) {
            assertThrows(RuntimeException.class, () -> service.authenticate("hs1@example.com", "sai"));
        }
        RuntimeException locked = assertThrows(RuntimeException.class, () -> service.authenticate("hs1@example.com", "dung-mat-khau"));
        assertTrue(locked.getMessage().contains("thử lại sau"), "IP gõ sai 5 lần phải bị chặn");

        fromIp("10.0.0.2");
        assertSame(user, service.authenticate("hs1@example.com", "dung-mat-khau"), "Chủ tài khoản ở IP khác vẫn đăng nhập được");
    }
}
