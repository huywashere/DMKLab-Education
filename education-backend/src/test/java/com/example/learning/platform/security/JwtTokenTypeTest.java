package com.example.learning.platform.security;

import com.example.learning.identity.entity.User;
import com.example.learning.identity.entity.UserRole;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class JwtTokenTypeTest {
    @Test
    void refreshTokenCannotBeUsedAsAccessTokenAndRotationsAreUnique() {
        JwtTokenProvider provider = new JwtTokenProvider("a".repeat(64), 60_000);
        User user = User.builder().id(UUID.randomUUID()).username("student")
                .email("student@example.com").fullName("Student")
                .role(UserRole.STUDENT).build();

        String access = provider.generateToken(user);
        String refresh = provider.generateRefreshToken(user);
        String nextRefresh = provider.generateRefreshToken(user);

        assertTrue(provider.validateToken(access));
        assertTrue(provider.validateToken(refresh));
        assertTrue(provider.isAccessToken(access));
        assertFalse(provider.isAccessToken(refresh));
        assertTrue(provider.isRefreshToken(refresh));
        assertFalse(provider.isRefreshToken(access));
        assertNotEquals(refresh, nextRefresh);
    }
}
