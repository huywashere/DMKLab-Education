package com.example.learning.identity.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.LocatorAdapter;
import io.jsonwebtoken.ProtectedHeader;
import io.jsonwebtoken.security.Jwk;
import io.jsonwebtoken.security.JwkSet;
import io.jsonwebtoken.security.Jwks;

import java.security.Key;
import java.time.Instant;
import java.util.Arrays;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Collectors;

/**
 * Xác minh ID token do Google hoặc Microsoft (Entra ID) cấp trước khi đăng nhập SSO. Không bao giờ tin
 * email mà trình duyệt tự gửi lên: chỉ dùng email nằm trong token đã được nhà cung cấp ký và cấp cho
 * đúng client ID của ứng dụng này.
 */
@Slf4j
@Component
public class OAuthTokenVerifier {

    public record VerifiedIdentity(String email, String name, String picture) {
    }

    static final String GOOGLE_TOKENINFO = "https://oauth2.googleapis.com/tokeninfo?id_token={token}";
    private static final Set<String> GOOGLE_ISSUERS = Set.of("accounts.google.com", "https://accounts.google.com");

    static final String MICROSOFT_JWKS = "https://login.microsoftonline.com/common/discovery/v2.0/keys";
    /** Không tải lại JWKS quá thường xuyên khi gặp kid lạ (tránh bị lợi dụng để gọi Microsoft liên tục). */
    private static final long JWKS_MIN_REFRESH_MS = 5 * 60_000L;

    private final String googleClientId;
    private final Function<String, Map<String, Object>> tokenInfoFetcher;
    private final String microsoftClientId;
    private final Set<String> microsoftAllowedTenants;
    private final Supplier<String> microsoftJwksFetcher;
    private final Map<String, Key> microsoftKeys = new ConcurrentHashMap<>();
    private volatile long microsoftKeysFetchedAt = 0;

    @Autowired
    public OAuthTokenVerifier(@Value("${app.oauth.google.client-id:}") String googleClientId,
                              @Value("${app.oauth.microsoft.client-id:}") String microsoftClientId,
                              @Value("${app.oauth.microsoft.allowed-tenant-ids:}") String microsoftAllowedTenants,
                              RestClient.Builder restClientBuilder) {
        this(googleClientId, fetcher(restClientBuilder.build()), microsoftClientId, microsoftAllowedTenants,
                jwksFetcher(restClientBuilder.build()));
    }

    OAuthTokenVerifier(String googleClientId, Function<String, Map<String, Object>> tokenInfoFetcher) {
        this(googleClientId, tokenInfoFetcher, "", "", () -> "{\"keys\":[]}");
    }

    OAuthTokenVerifier(String googleClientId, Function<String, Map<String, Object>> tokenInfoFetcher,
                       String microsoftClientId, String microsoftAllowedTenants, Supplier<String> microsoftJwksFetcher) {
        this.googleClientId = googleClientId == null ? "" : googleClientId.trim();
        this.tokenInfoFetcher = tokenInfoFetcher;
        this.microsoftClientId = microsoftClientId == null ? "" : microsoftClientId.trim();
        this.microsoftAllowedTenants = microsoftAllowedTenants == null ? Set.of()
                : Arrays.stream(microsoftAllowedTenants.split(","))
                .map(s -> s.trim().toLowerCase(Locale.ROOT)).filter(s -> !s.isEmpty())
                .collect(Collectors.toUnmodifiableSet());
        this.microsoftJwksFetcher = microsoftJwksFetcher;
    }

    public VerifiedIdentity verify(String provider, String token) {
        String p = provider == null ? "" : provider.trim().toUpperCase();
        if ("GOOGLE".equals(p)) {
            return verifyGoogle(token);
        }
        if ("MICROSOFT".equals(p)) {
            return verifyMicrosoft(token);
        }
        throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED,
                "Đăng nhập bằng " + (p.isEmpty() ? "SSO" : p) + " chưa được hỗ trợ. Vui lòng đăng nhập bằng tài khoản và mật khẩu.");
    }

    /**
     * ID token Microsoft (v2.0): kiểm tra chữ ký bằng khóa công khai của Entra ID, audience = client ID,
     * issuer khớp tenant trong token, còn hạn. Email chỉ được tin khi tenant nằm trong danh sách cho phép,
     * hoặc khi Microsoft xác nhận chủ sở hữu tên miền email (claim xms_edov) — tránh lỗi "nOAuth", khi một
     * tenant khác tự đặt email trùng với tài khoản của trường.
     */
    VerifiedIdentity verifyMicrosoft(String idToken) {
        if (microsoftClientId.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Đăng nhập Microsoft 365 chưa được cấu hình trên máy chủ.");
        }
        if (idToken == null || idToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Thiếu token đăng nhập Microsoft.");
        }

        Claims claims;
        try {
            claims = Jwts.parser()
                    .keyLocator(new LocatorAdapter<Key>() {
                        @Override
                        protected Key locate(ProtectedHeader header) {
                            return microsoftKey(header.getKeyId());
                        }
                    })
                    .requireAudience(microsoftClientId)
                    .clockSkewSeconds(60)
                    .build()
                    .parseSignedClaims(idToken.trim())
                    .getPayload();
        } catch (JwtException | IllegalArgumentException e) {
            log.warn("[SSO_MICROSOFT] Token không hợp lệ: {}", e.getMessage());
            throw invalidMicrosoft();
        }

        String tid = str(claims.get("tid")).toLowerCase(Locale.ROOT);
        if (tid.isEmpty()
                || !("https://login.microsoftonline.com/" + tid + "/v2.0").equalsIgnoreCase(str(claims.getIssuer()))
                || claims.getExpiration() == null) {
            throw invalidMicrosoft();
        }

        String email;
        if (!microsoftAllowedTenants.isEmpty()) {
            if (!microsoftAllowedTenants.contains(tid)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Tài khoản Microsoft này không thuộc trường được phép đăng nhập.");
            }
            email = str(claims.get("email"));
            if (email.isBlank()) email = str(claims.get("preferred_username"));
        } else {
            if (!"true".equalsIgnoreCase(str(claims.get("xms_edov")))) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "Không xác minh được email Microsoft. Quản trị viên cần khai báo tenant của trường (MICROSOFT_OAUTH_ALLOWED_TENANT_IDS).");
            }
            email = str(claims.get("email"));
        }
        email = email.toLowerCase(Locale.ROOT).trim();
        if (email.isEmpty() || !email.contains("@")) throw invalidMicrosoft();
        return new VerifiedIdentity(email, emptyToNull(str(claims.get("name"))), null);
    }

    private Key microsoftKey(String kid) {
        if (kid == null || kid.isBlank()) throw new JwtException("Thiếu kid");
        Key key = microsoftKeys.get(kid);
        if (key != null) return key;
        synchronized (microsoftKeys) {
            key = microsoftKeys.get(kid);
            if (key == null && System.currentTimeMillis() - microsoftKeysFetchedAt > JWKS_MIN_REFRESH_MS) {
                loadMicrosoftKeys();
                key = microsoftKeys.get(kid);
            }
        }
        if (key == null) throw new JwtException("Không tìm thấy khóa ký " + kid);
        return key;
    }

    private void loadMicrosoftKeys() {
        microsoftKeysFetchedAt = System.currentTimeMillis();
        try {
            JwkSet set = Jwks.setParser().ignoreUnsupported(true).build().parse(microsoftJwksFetcher.get());
            Map<String, Key> fresh = new ConcurrentHashMap<>();
            for (Jwk<?> jwk : set.getKeys()) {
                if (jwk.getId() != null) fresh.put(jwk.getId(), jwk.toKey());
            }
            if (!fresh.isEmpty()) {
                microsoftKeys.clear();
                microsoftKeys.putAll(fresh);
            }
        } catch (RuntimeException e) {
            log.warn("[SSO_MICROSOFT] Không tải được JWKS: {}", e.getMessage());
        }
    }

    private static Supplier<String> jwksFetcher(RestClient client) {
        return () -> client.get().uri(MICROSOFT_JWKS).retrieve().body(String.class);
    }

    private static ResponseStatusException invalidMicrosoft() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Token đăng nhập Microsoft không hợp lệ hoặc đã hết hạn.");
    }

    VerifiedIdentity verifyGoogle(String idToken) {
        if (googleClientId.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Đăng nhập Google chưa được cấu hình trên máy chủ.");
        }
        if (idToken == null || idToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Thiếu token đăng nhập Google.");
        }

        Map<String, Object> info;
        try {
            info = tokenInfoFetcher.apply(idToken.trim());
        } catch (RestClientException e) {
            log.warn("[SSO_GOOGLE] Google từ chối token: {}", e.getMessage());
            throw invalid();
        }
        if (info == null) throw invalid();

        if (!googleClientId.equals(str(info.get("aud")))) throw invalid();
        if (!GOOGLE_ISSUERS.contains(str(info.get("iss")))) throw invalid();
        if (!"true".equalsIgnoreCase(str(info.get("email_verified")))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email Google chưa được xác minh.");
        }
        long exp = parseLong(info.get("exp"));
        if (exp <= Instant.now().getEpochSecond()) throw invalid();

        String email = str(info.get("email")).toLowerCase().trim();
        if (email.isEmpty() || !email.contains("@")) throw invalid();
        return new VerifiedIdentity(email, emptyToNull(str(info.get("name"))), emptyToNull(str(info.get("picture"))));
    }

    @SuppressWarnings("unchecked")
    private static Function<String, Map<String, Object>> fetcher(RestClient client) {
        return token -> client.get().uri(GOOGLE_TOKENINFO, token).retrieve().body(Map.class);
    }

    private static ResponseStatusException invalid() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Token đăng nhập Google không hợp lệ hoặc đã hết hạn.");
    }

    private static String str(Object o) {
        return o == null ? "" : o.toString();
    }

    private static String emptyToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }

    private static long parseLong(Object o) {
        try {
            return Long.parseLong(str(o));
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
