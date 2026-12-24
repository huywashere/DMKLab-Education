package com.example.learning.identity.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

/**
 * Xác minh ID token do Google cấp trước khi đăng nhập SSO. Không bao giờ tin email mà trình duyệt
 * tự gửi lên: chỉ dùng email nằm trong token đã được Google xác nhận và cấp cho đúng client ID
 * của ứng dụng này.
 */
@Slf4j
@Component
public class OAuthTokenVerifier {

    public record VerifiedIdentity(String email, String name, String picture) {
    }

    static final String GOOGLE_TOKENINFO = "https://oauth2.googleapis.com/tokeninfo?id_token={token}";
    private static final Set<String> GOOGLE_ISSUERS = Set.of("accounts.google.com", "https://accounts.google.com");

    private final String googleClientId;
    private final Function<String, Map<String, Object>> tokenInfoFetcher;

    @Autowired
    public OAuthTokenVerifier(@Value("${app.oauth.google.client-id:}") String googleClientId,
                              RestClient.Builder restClientBuilder) {
        this(googleClientId, fetcher(restClientBuilder.build()));
    }

    OAuthTokenVerifier(String googleClientId, Function<String, Map<String, Object>> tokenInfoFetcher) {
        this.googleClientId = googleClientId == null ? "" : googleClientId.trim();
        this.tokenInfoFetcher = tokenInfoFetcher;
    }

    public VerifiedIdentity verify(String provider, String token) {
        String p = provider == null ? "" : provider.trim().toUpperCase();
        if ("GOOGLE".equals(p)) {
            return verifyGoogle(token);
        }
        // Microsoft 365 cần xác minh chữ ký JWT qua JWKS của Entra ID: chưa hỗ trợ, nên từ chối
        // thay vì tin email do trình duyệt gửi lên.
        throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED,
                "Đăng nhập bằng " + (p.isEmpty() ? "SSO" : p) + " chưa được hỗ trợ. Vui lòng đăng nhập bằng tài khoản và mật khẩu.");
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
