package com.example.learning.identity.service;

import com.example.learning.identity.dto.AuthDto;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.identity.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.AdditionalAnswers.returnsFirstArg;

class UserServiceRegistrationTest {
    private final UserRepository repository = mock(UserRepository.class);
    private final BCryptPasswordEncoder encoder = mock(BCryptPasswordEncoder.class);
    private final UserService service = new UserService(repository, encoder,
            mock(com.example.learning.platform.email.EmailService.class),
            new com.example.learning.platform.security.ShortLivedStore(),
            new com.example.learning.platform.security.OneTimeCodeService(new com.example.learning.platform.security.ShortLivedStore()));

    @Test
    void rejectsPrivilegedSelfRegistration() {
        for (String role : new String[]{"ADMIN", "SUPER_ADMIN"}) {
            AuthDto.RegisterRequest request = request(role);
            assertThrows(IllegalArgumentException.class, () -> service.register(request));
        }
        verify(repository, never()).save(any());
    }

    @Test
    void ssoClaimOfUnverifiedAccountDropsSquatterCredentials() {
        // Kẻ xấu đăng ký trước bằng email của nạn nhân, đặt mật khẩu và 2FA; nạn nhân rồi đăng nhập bằng Google.
        com.example.learning.identity.entity.User squatted = com.example.learning.identity.entity.User.builder()
                .username("victim").email("victim@example.com").passwordHash("attacker-hash")
                .role(UserRole.STUDENT).build();
        squatted.setEmailVerified(false);
        squatted.setTotpEnabled(true);
        squatted.setTotpSecret("attacker-totp");
        when(repository.findByEmail("victim@example.com")).thenReturn(java.util.Optional.of(squatted));
        when(encoder.encode(any())).thenReturn("random-hash");
        assertEquals(true, service.isUnverifiedAccount("Victim@Example.com"));

        AuthDto.OAuthLoginRequest req = new AuthDto.OAuthLoginRequest();
        req.setEmail("Victim@Example.com");
        service.registerOrLoginOAuth(req);

        assertEquals("random-hash", squatted.getPasswordHash());
        assertEquals(false, squatted.isTotpEnabled());
        assertEquals(null, squatted.getTotpSecret());
        assertEquals(true, squatted.isEmailVerified());
    }

    @Test
    void permitsTeacherRegistration() {
        when(encoder.encode("Hoc-toan-moi-ngay")).thenReturn("encoded-password");
        when(repository.save(any())).thenAnswer(returnsFirstArg());
        AuthDto.RegisterRequest request = request("TEACHER");
        assertEquals(UserRole.TEACHER, service.register(request).getRole());
    }

    @Test
    void rejectsWeakPasswords() {
        String tooLong = "ữ".repeat(25); // 25 ký tự nhưng 75 byte: bcrypt sẽ cắt bớt
        for (String weak : new String[]{"12345678", "aaaaaaaa", "new_user-2026", tooLong}) {
            AuthDto.RegisterRequest request = request("STUDENT");
            request.setPassword(weak);
            assertThrows(IllegalArgumentException.class, () -> service.register(request), weak);
        }
        verify(repository, never()).save(any());
    }

    @Test
    void childStudentNeedsParentConsent() {
        when(repository.save(any())).thenAnswer(returnsFirstArg());
        int tenYearsOld = java.time.Year.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).getValue() - 10;

        AuthDto.RegisterRequest noParent = request("STUDENT");
        noParent.setBirthYear(tenYearsOld);
        assertThrows(IllegalArgumentException.class, () -> service.register(noParent));

        AuthDto.RegisterRequest child = request("STUDENT");
        child.setBirthYear(tenYearsOld);
        child.setParentEmail("me@example.com");
        assertEquals("PENDING", service.register(child).getConsentStatus());

        AuthDto.RegisterRequest teen = request("STUDENT");
        teen.setBirthYear(tenYearsOld - 6); // 16 tuổi: không còn là trẻ em
        assertEquals("NOT_REQUIRED", service.register(teen).getConsentStatus());
    }

    private AuthDto.RegisterRequest request(String role) {
        AuthDto.RegisterRequest request = new AuthDto.RegisterRequest();
        request.setUsername("new_user");
        request.setEmail("new@example.com");
        request.setPassword("Hoc-toan-moi-ngay");
        request.setFullName("New User");
        request.setRole(role);
        return request;
    }
}
