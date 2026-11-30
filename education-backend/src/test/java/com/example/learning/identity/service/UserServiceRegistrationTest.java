package com.example.learning.identity.service;

import com.example.learning.identity.dto.AuthDto;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.identity.repository.UserRepository;
import com.example.learning.platform.email.EmailService;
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
    private final UserService service = new UserService(repository, encoder, mock(EmailService.class));

    @Test
    void rejectsPrivilegedSelfRegistration() {
        for (String role : new String[]{"ADMIN", "SUPER_ADMIN"}) {
            AuthDto.RegisterRequest request = request(role);
            assertThrows(IllegalArgumentException.class, () -> service.register(request));
        }
        verify(repository, never()).save(any());
    }

    @Test
    void permitsTeacherRegistration() {
        when(encoder.encode("password123")).thenReturn("encoded-password");
        when(repository.save(any())).thenAnswer(returnsFirstArg());
        AuthDto.RegisterRequest request = request("TEACHER");
        assertEquals(UserRole.TEACHER, service.register(request).getRole());
    }

    private AuthDto.RegisterRequest request(String role) {
        AuthDto.RegisterRequest request = new AuthDto.RegisterRequest();
        request.setUsername("new_user");
        request.setEmail("new@example.com");
        request.setPassword("password123");
        request.setFullName("New User");
        request.setRole(role);
        return request;
    }
}
