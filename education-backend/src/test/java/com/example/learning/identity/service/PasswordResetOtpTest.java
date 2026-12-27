package com.example.learning.identity.service;

import com.example.learning.identity.entity.User;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.identity.repository.UserRepository;
import com.example.learning.platform.email.EmailService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class PasswordResetOtpTest {

    private static final String EMAIL = "an.student@dmklab.edu.vn";

    private UserRepository repo;
    private EmailService email;
    private BCryptPasswordEncoder encoder;
    private UserService service;
    private User user;
    private final AtomicLong now = new AtomicLong(1_000_000L);

    @BeforeEach
    void setUp() {
        repo = mock(UserRepository.class);
        email = mock(EmailService.class);
        encoder = new BCryptPasswordEncoder(4);
        var codes = new com.example.learning.platform.security.OneTimeCodeService(new com.example.learning.platform.security.ShortLivedStore());
        codes.clock = now::get;
        service = new UserService(repo, encoder, email, new com.example.learning.platform.security.ShortLivedStore(), codes);
        user = User.builder().id(UUID.randomUUID()).username("student_an").email(EMAIL)
                .fullName("An").role(UserRole.STUDENT).passwordHash("old").active(true).build();
        when(repo.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(repo.findByEmail(argThat(e -> !EMAIL.equals(e)))).thenReturn(Optional.empty());
    }

    private String requestAndCaptureOtp() {
        service.requestPasswordReset(EMAIL);
        ArgumentCaptor<String> otp = ArgumentCaptor.forClass(String.class);
        verify(email, atLeastOnce()).sendPasswordResetOtpEmail(eq(EMAIL), any(), otp.capture());
        return otp.getValue();
    }

    @Test
    void otpIsEmailedAndResetsPasswordOnce() {
        String otp = requestAndCaptureOtp();
        assertTrue(otp.matches("\\d{6}"));

        service.resetPasswordWithOtp(EMAIL.toUpperCase(), otp, "NewSecurePassword2026!");
        assertTrue(encoder.matches("NewSecurePassword2026!", user.getPasswordHash()));

        // Mã chỉ dùng được một lần
        assertThrows(RuntimeException.class, () -> service.resetPasswordWithOtp(EMAIL, otp, "Another2026!pass"));
    }

    @Test
    void unknownOrDisabledEmailSendsNothingAndRevealsNothing() {
        assertDoesNotThrow(() -> service.requestPasswordReset("nobody@example.com"));
        user.setActive(false);
        assertDoesNotThrow(() -> service.requestPasswordReset(EMAIL));
        verifyNoInteractions(email);
    }

    @Test
    void otpExpiresAfter15Minutes() {
        String otp = requestAndCaptureOtp();
        now.addAndGet(UserService.OTP_TTL.toMillis() + 1);
        assertThrows(RuntimeException.class, () -> service.resetPasswordWithOtp(EMAIL, otp, "NewSecurePassword2026!"));
        verify(repo, never()).save(any());
    }

    @Test
    void tooManyWrongGuessesBurnTheCode() {
        String otp = requestAndCaptureOtp();
        String wrong = otp.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < com.example.learning.platform.security.OneTimeCodeService.MAX_ATTEMPTS; i++) {
            assertThrows(RuntimeException.class, () -> service.resetPasswordWithOtp(EMAIL, wrong, "NewSecurePassword2026!"));
        }
        // Ngay cả mã đúng cũng không còn dùng được: phải yêu cầu mã mới
        assertThrows(RuntimeException.class, () -> service.resetPasswordWithOtp(EMAIL, otp, "NewSecurePassword2026!"));
        verify(repo, never()).save(any());
    }
}
