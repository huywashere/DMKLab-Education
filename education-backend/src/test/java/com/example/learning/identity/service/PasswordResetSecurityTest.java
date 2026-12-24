package com.example.learning.identity.service;

import com.example.learning.identity.entity.User;
import com.example.learning.identity.repository.UserRepository;
import com.example.learning.platform.email.EmailService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PasswordResetSecurityTest {
    @Mock UserRepository users;
    @Mock BCryptPasswordEncoder encoder;
    @Mock EmailService email;
    @InjectMocks UserService service;

    @Test
    void codeIsUnavailableWhenEmailWasNotDelivered() {
        User user = User.builder().email("student@example.com").fullName("Student").build();
        when(users.findByEmail("student@example.com")).thenReturn(Optional.of(user));
        when(email.sendPasswordResetOtpEmail(eq("student@example.com"), eq("Student"), anyString())).thenReturn(false);

        service.generatePasswordResetOtp("Student@Example.com");

        assertThrows(RuntimeException.class,
                () -> service.resetPasswordWithOtp("student@example.com", "123456", "new-password"));
        verify(encoder, never()).encode(anyString());
        verify(users, never()).save(any());
    }

    @Test
    void unknownEmailDoesNotCreateResetCode() {
        when(users.findByEmail("missing@example.com")).thenReturn(Optional.empty());
        service.generatePasswordResetOtp("missing@example.com");
        verifyNoInteractions(email);
        assertThrows(RuntimeException.class,
                () -> service.resetPasswordWithOtp("missing@example.com", "123456", "new-password"));
    }
}
