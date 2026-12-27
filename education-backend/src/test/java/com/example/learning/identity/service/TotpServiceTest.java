package com.example.learning.identity.service;

import com.example.learning.identity.entity.User;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.identity.repository.UserRepository;
import com.example.learning.platform.security.ShortLivedStore;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class TotpServiceTest {

    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private final AtomicLong now = new AtomicLong(1_700_000_000_000L);
    private TotpService service;
    private User user;

    @BeforeEach
    void setUp() {
        service = new TotpService(mock(UserRepository.class), encoder, new ShortLivedStore(), "", "x".repeat(64));
        service.clock = now::get;
        user = User.builder().id(UUID.randomUUID()).username("co_lan").email("lan@example.test").fullName("Cô Lan")
                .role(UserRole.TEACHER).passwordHash(encoder.encode("Mat-khau-cua-co")).active(true).build();
    }

    private String currentCode(String secret) {
        return TotpService.hotp(TotpService.base32Decode(secret), now.get() / 30_000L);
    }

    @Test
    void matchesRfc6238TestVector() {
        byte[] key = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);
        assertEquals("287082", TotpService.hotp(key, 59 / 30));
        assertEquals("081804", TotpService.hotp(key, 1111111109L / 30));
        assertArrayEquals(key, TotpService.base32Decode(TotpService.base32(key)));
    }

    @Test
    void setupEnableAndLoginWithCode() {
        TotpService.Setup setup = service.beginSetup(user);
        assertTrue(setup.otpauthUri().startsWith("otpauth://totp/DMKLab%3Aco_lan?secret=" + setup.secret()));
        assertNotEquals(setup.secret(), user.getTotpSecret(), "bí mật phải được mã hoá khi lưu");
        assertThrows(IllegalArgumentException.class, () -> service.enable(user, "000000"));

        List<String> recovery = service.enable(user, currentCode(setup.secret()));
        assertTrue(user.isTotpEnabled());
        assertEquals(8, recovery.size());

        now.addAndGet(30_000);
        assertTrue(service.verify(user, currentCode(setup.secret())));
        // Cùng một mã không dùng được lần thứ hai (chống người nhìn trộm dùng lại).
        assertFalse(service.verify(user, currentCode(setup.secret())));
    }

    @Test
    void recoveryCodeWorksOnce() {
        TotpService.Setup setup = service.beginSetup(user);
        String code = service.enable(user, currentCode(setup.secret())).get(0);
        assertTrue(service.verify(user, code.toUpperCase()));
        assertFalse(service.verify(user, code));
        assertEquals(7, service.remainingRecoveryCodes(user));
    }

    @Test
    void locksAfterFiveWrongCodes() {
        TotpService.Setup setup = service.beginSetup(user);
        service.enable(user, currentCode(setup.secret()));
        now.addAndGet(60_000);
        for (int i = 0; i < 5; i++) {
            assertThrows(IllegalArgumentException.class, () -> service.requireCode(user, "000000"));
        }
        // Đã khoá: mã đúng cũng bị từ chối trong 15 phút.
        assertThrows(IllegalStateException.class, () -> service.requireCode(user, currentCode(setup.secret())));
    }

    @Test
    void disableNeedsPasswordAndCode() {
        TotpService.Setup setup = service.beginSetup(user);
        service.enable(user, currentCode(setup.secret()));
        now.addAndGet(30_000);
        assertThrows(IllegalArgumentException.class, () -> service.disable(user, "sai-mat-khau", currentCode(setup.secret())));
        service.disable(user, "Mat-khau-cua-co", currentCode(setup.secret()));
        assertFalse(user.isTotpEnabled());
        assertNull(user.getTotpSecret());
    }
}
