package com.example.learning.platform.admin;

import com.example.learning.identity.entity.User;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.identity.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.mock.env.MockEnvironment;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class SecurityHealthServiceTest {

    private UserRepository users;
    private MockEnvironment env;
    private ObjectProvider<StringRedisTemplate> noRedis;

    @BeforeEach
    @SuppressWarnings("unchecked")
    void setUp() {
        users = mock(UserRepository.class);
        env = new MockEnvironment();
        noRedis = mock(ObjectProvider.class);
        when(users.findAllById(any())).thenReturn(List.of());
        when(users.countByRole(UserRole.SUPER_ADMIN)).thenReturn(1L);
    }

    private Map<String, SecurityHealthService.Check> run() {
        SecurityHealthService.Report r = new SecurityHealthService(env, users, noRedis).run();
        return r.checks().stream().collect(Collectors.toMap(SecurityHealthService.Check::id, Function.identity()));
    }

    @Test
    void placeholderSecretsAndSeedAccountsFail() {
        env.setProperty("app.jwt.secret", "replace_with_a_unique_random_secret_of_at_least_64_characters");
        env.setProperty("INTERNAL_API_KEY", "replace_with_a_separate_unique_random_internal_key");
        User seed = new User();
        seed.setActive(true);
        seed.setPasswordHash(SecurityHealthService.SEED_PASSWORD_HASH);
        when(users.findAllById(any())).thenReturn(List.of(seed));

        Map<String, SecurityHealthService.Check> c = run();

        assertEquals(SecurityHealthService.Status.FAIL, c.get("jwt-secret").status());
        assertEquals(SecurityHealthService.Status.FAIL, c.get("internal-key").status());
        assertEquals(SecurityHealthService.Status.FAIL, c.get("seed-accounts").status());
        assertEquals(SecurityHealthService.Status.WARN, c.get("redis").status());
    }

    @Test
    void hardenedConfigPassesAndNeverLeaksSecrets() {
        String secret = "k".repeat(10) + "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$";
        env.setProperty("app.jwt.secret", secret);
        env.setProperty("app.jwt.expiration-ms", "900000");
        env.setProperty("INTERNAL_API_KEY", "internal-0123456789-abcdefghijklmnop");
        env.setProperty("app.cors.allowed-origins", "https://dmklab.edu.vn");
        env.setProperty("app.oauth.google.client-id", "abc.apps.googleusercontent.com");

        SecurityHealthService.Report r = new SecurityHealthService(env, users, noRedis).run();
        Map<String, SecurityHealthService.Check> c = r.checks().stream()
                .collect(Collectors.toMap(SecurityHealthService.Check::id, Function.identity()));

        assertEquals(SecurityHealthService.Status.PASS, c.get("jwt-secret").status());
        assertEquals(SecurityHealthService.Status.PASS, c.get("jwt-lifetime").status());
        assertEquals(SecurityHealthService.Status.PASS, c.get("internal-key").status());
        assertEquals(SecurityHealthService.Status.PASS, c.get("cors").status());
        assertEquals(SecurityHealthService.Status.PASS, c.get("seed-accounts").status());
        assertEquals(SecurityHealthService.Status.PASS, c.get("sso").status());
        assertTrue(r.score() > 0 && r.score() <= 100);
        r.checks().forEach(check -> {
            assertFalse(check.detail().contains(secret));
            assertFalse(check.detail().contains("internal-0123456789"));
        });
    }

    @Test
    void wildcardCorsFails() {
        env.setProperty("app.cors.allowed-origins", "*");
        assertEquals(SecurityHealthService.Status.FAIL, run().get("cors").status());
    }
}
