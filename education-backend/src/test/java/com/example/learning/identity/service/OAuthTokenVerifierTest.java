package com.example.learning.identity.service;

import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class OAuthTokenVerifierTest {

    private static final String CLIENT_ID = "123-abc.apps.googleusercontent.com";

    private static Map<String, Object> validInfo() {
        Map<String, Object> m = new HashMap<>();
        m.put("aud", CLIENT_ID);
        m.put("iss", "https://accounts.google.com");
        m.put("email", "An.Nguyen@School.edu.vn");
        m.put("email_verified", "true");
        m.put("exp", String.valueOf(Instant.now().getEpochSecond() + 600));
        m.put("name", "Nguyễn An");
        return m;
    }

    private static int status(Runnable r) {
        return assertThrows(ResponseStatusException.class, r::run).getStatusCode().value();
    }

    @Test
    void acceptsTokenIssuedForThisAppAndUsesEmailFromToken() {
        OAuthTokenVerifier v = new OAuthTokenVerifier(CLIENT_ID, t -> validInfo());
        OAuthTokenVerifier.VerifiedIdentity id = v.verify("GOOGLE", "id-token");
        assertEquals("an.nguyen@school.edu.vn", id.email());
        assertEquals("Nguyễn An", id.name());
    }

    @Test
    void rejectsTokenForAnotherAppUnverifiedEmailOrExpired() {
        Map<String, Object> otherAud = validInfo();
        otherAud.put("aud", "someone-else");
        assertEquals(401, status(() -> new OAuthTokenVerifier(CLIENT_ID, t -> otherAud).verify("GOOGLE", "x")));

        Map<String, Object> unverified = validInfo();
        unverified.put("email_verified", "false");
        assertEquals(401, status(() -> new OAuthTokenVerifier(CLIENT_ID, t -> unverified).verify("GOOGLE", "x")));

        Map<String, Object> expired = validInfo();
        expired.put("exp", String.valueOf(Instant.now().getEpochSecond() - 1));
        assertEquals(401, status(() -> new OAuthTokenVerifier(CLIENT_ID, t -> expired).verify("GOOGLE", "x")));

        assertEquals(401, status(() -> new OAuthTokenVerifier(CLIENT_ID, t -> {
            throw new RestClientException("400 invalid_token");
        }).verify("GOOGLE", "x")));
    }

    @Test
    void refusesWhenNotConfiguredMissingTokenOrUnsupportedProvider() {
        assertEquals(503, status(() -> new OAuthTokenVerifier("", t -> validInfo()).verify("GOOGLE", "x")));
        assertEquals(401, status(() -> new OAuthTokenVerifier(CLIENT_ID, t -> validInfo()).verify("GOOGLE", " ")));
        // Microsoft chưa cấu hình client ID trên máy chủ → 503; nhà cung cấp lạ → 501.
        assertEquals(503, status(() -> new OAuthTokenVerifier(CLIENT_ID, t -> validInfo()).verify("MICROSOFT", "x")));
        assertEquals(501, status(() -> new OAuthTokenVerifier(CLIENT_ID, t -> validInfo()).verify("APPLE", "x")));
    }
}
