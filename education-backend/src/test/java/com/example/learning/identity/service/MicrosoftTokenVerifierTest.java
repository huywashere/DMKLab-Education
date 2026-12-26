package com.example.learning.identity.service;

import io.jsonwebtoken.Jwts;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigInteger;
import java.security.KeyPair;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;

class MicrosoftTokenVerifierTest {

    private static final String CLIENT_ID = "11111111-2222-3333-4444-555555555555";
    private static final String TENANT = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
    private static final KeyPair KEYS = Jwts.SIG.RS256.keyPair().build();
    private static final KeyPair OTHER_KEYS = Jwts.SIG.RS256.keyPair().build();

    private static String b64(BigInteger v) {
        byte[] bytes = v.toByteArray();
        if (bytes.length > 1 && bytes[0] == 0) bytes = java.util.Arrays.copyOfRange(bytes, 1, bytes.length);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String jwks() {
        RSAPublicKey pub = (RSAPublicKey) KEYS.getPublic();
        return "{\"keys\":[{\"kty\":\"RSA\",\"use\":\"sig\",\"kid\":\"k1\",\"n\":\"" + b64(pub.getModulus())
                + "\",\"e\":\"" + b64(pub.getPublicExponent()) + "\"}]}";
    }

    private static String token(KeyPair keys, String aud, String tid, Map<String, Object> extra, Instant exp) {
        return Jwts.builder()
                .header().keyId("k1").and()
                .issuer("https://login.microsoftonline.com/" + tid + "/v2.0")
                .audience().add(aud).and()
                .claim("tid", tid)
                .claim("name", "Cô Lan")
                .claims(extra)
                .issuedAt(Date.from(Instant.now().minusSeconds(60)))
                .expiration(Date.from(exp))
                .signWith(keys.getPrivate())
                .compact();
    }

    private static String valid(Map<String, Object> extra) {
        return token(KEYS, CLIENT_ID, TENANT, extra, Instant.now().plusSeconds(3600));
    }

    private OAuthTokenVerifier verifier(String allowedTenants) {
        return new OAuthTokenVerifier("", t -> null, CLIENT_ID, allowedTenants, MicrosoftTokenVerifierTest::jwks);
    }

    private static int status(Runnable r) {
        try {
            r.run();
            return 200;
        } catch (ResponseStatusException e) {
            return e.getStatusCode().value();
        }
    }

    @Test
    void acceptsSignedTokenFromAllowedTenant() {
        OAuthTokenVerifier.VerifiedIdentity id = verifier(TENANT.toUpperCase())
                .verify("MICROSOFT", valid(Map.of("preferred_username", "Lan.Nguyen@School.edu.vn")));

        assertEquals("lan.nguyen@school.edu.vn", id.email());
        assertEquals("Cô Lan", id.name());
    }

    @Test
    void rejectsOtherTenantWhenAllowListIsSet() {
        String fromOther = token(KEYS, CLIENT_ID, "ffffffff-0000-0000-0000-000000000000",
                Map.of("email", "victim@school.edu.vn"), Instant.now().plusSeconds(3600));
        assertEquals(403, status(() -> verifier(TENANT).verify("MICROSOFT", fromOther)));
    }

    @Test
    void withoutAllowListOnlyTrustsDomainVerifiedEmail() {
        assertEquals(401, status(() -> verifier("").verify("MICROSOFT", valid(Map.of("email", "victim@school.edu.vn")))));
        assertEquals("a@school.edu.vn", verifier("")
                .verify("MICROSOFT", valid(Map.of("email", "a@school.edu.vn", "xms_edov", true))).email());
    }

    @Test
    void rejectsForgedWrongAudienceExpiredOrMismatchedIssuer() {
        Map<String, Object> e = Map.of("email", "a@school.edu.vn");
        OAuthTokenVerifier v = verifier(TENANT);
        assertEquals(401, status(() -> v.verify("MICROSOFT", token(OTHER_KEYS, CLIENT_ID, TENANT, e, Instant.now().plusSeconds(3600)))));
        assertEquals(401, status(() -> v.verify("MICROSOFT", token(KEYS, "another-app", TENANT, e, Instant.now().plusSeconds(3600)))));
        assertEquals(401, status(() -> v.verify("MICROSOFT", token(KEYS, CLIENT_ID, TENANT, e, Instant.now().minusSeconds(600)))));
        String wrongIssuer = Jwts.builder().header().keyId("k1").and()
                .issuer("https://evil.example/" + TENANT + "/v2.0").audience().add(CLIENT_ID).and()
                .claim("tid", TENANT).claim("email", "a@school.edu.vn")
                .expiration(Date.from(Instant.now().plusSeconds(3600))).signWith(KEYS.getPrivate()).compact();
        assertEquals(401, status(() -> v.verify("MICROSOFT", wrongIssuer)));
        assertEquals(401, status(() -> v.verify("MICROSOFT", "not-a-jwt")));
    }

    @Test
    void cachesJwksBetweenLogins() {
        AtomicInteger fetches = new AtomicInteger();
        OAuthTokenVerifier v = new OAuthTokenVerifier("", t -> null, CLIENT_ID, TENANT, () -> {
            fetches.incrementAndGet();
            return jwks();
        });
        v.verify("MICROSOFT", valid(Map.of("email", "a@school.edu.vn")));
        v.verify("MICROSOFT", valid(Map.of("email", "b@school.edu.vn")));
        assertEquals(1, fetches.get());
    }
}
