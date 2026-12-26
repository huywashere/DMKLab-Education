package com.example.learning.identity.service;

import com.example.learning.identity.entity.User;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.identity.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.*;

class AdminBootstrapTest {

    private UserRepository repo;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);

    @BeforeEach
    void setUp() {
        repo = mock(UserRepository.class);
        when(repo.findByEmail(any())).thenReturn(Optional.empty());
    }

    private AdminBootstrap bootstrap(String email, String password) {
        return new AdminBootstrap(repo, encoder, email, password, "Chủ hệ thống");
    }

    @Test
    void createsFirstSuperAdminWhenNoneExists() {
        when(repo.existsByRoleInAndActiveTrue(anyCollection())).thenReturn(false);

        bootstrap("Owner@School.edu.vn", "Very-Long-Secret-2026").run(null);

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(repo).save(saved.capture());
        User u = saved.getValue();
        assertEquals("owner@school.edu.vn", u.getEmail());
        assertEquals("owner", u.getUsername());
        assertEquals(UserRole.SUPER_ADMIN, u.getRole());
        assertTrue(u.isActive());
        assertTrue(encoder.matches("Very-Long-Secret-2026", u.getPasswordHash()));
    }

    @Test
    void doesNothingOnceAnAdminExists() {
        when(repo.existsByRoleInAndActiveTrue(anyCollection())).thenReturn(true);
        bootstrap("owner@school.edu.vn", "Very-Long-Secret-2026").run(null);
        verify(repo, never()).save(any());
    }

    @Test
    void refusesWeakPasswordsAndMissingConfig() {
        when(repo.existsByRoleInAndActiveTrue(anyCollection())).thenReturn(false);
        bootstrap("owner@school.edu.vn", "password123").run(null);
        bootstrap("owner@school.edu.vn", "short").run(null);
        bootstrap("", "").run(null);
        bootstrap("not-an-email", "Very-Long-Secret-2026").run(null);
        verify(repo, never()).save(any());
    }

    @Test
    void promotesExistingAccountWithThatEmail() {
        when(repo.existsByRoleInAndActiveTrue(anyCollection())).thenReturn(false);
        User existing = User.builder().username("thay.minh").email("owner@school.edu.vn")
                .fullName("Thầy Minh").role(UserRole.TEACHER).passwordHash("x").active(false).build();
        when(repo.findByEmail("owner@school.edu.vn")).thenReturn(Optional.of(existing));

        bootstrap("owner@school.edu.vn", "Very-Long-Secret-2026").run(null);

        assertEquals(UserRole.SUPER_ADMIN, existing.getRole());
        assertTrue(existing.isActive());
        assertEquals("thay.minh", existing.getUsername());
        verify(repo).save(existing);
    }
}
