package com.example.learning.platform.security;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Arrays;
import java.util.Optional;

/**
 * Refresh token nằm trong cookie HttpOnly: JavaScript của trang (kể cả mã độc chèn qua XSS) không đọc được.
 * Access token ngắn hạn chỉ giữ trong bộ nhớ của tab.
 *
 * <p>Mặc định SameSite=Lax, Secure: đúng cho triển khai cùng site (Nginx chuyển /api về backend, hoặc
 * localhost:3000 → localhost:8080). Nếu frontend và API ở hai tên miền khác nhau, đặt
 * {@code AUTH_COOKIE_SAME_SITE=None} (bắt buộc HTTPS); trình duyệt chặn cookie bên thứ ba thì người dùng
 * phải đăng nhập lại khi access token hết hạn.
 */
@Component
public class RefreshTokenCookie {

    public static final String NAME = "dmk_refresh";

    private final boolean secure;
    private final String sameSite;
    private final String path;

    public RefreshTokenCookie(@Value("${app.auth.refresh-cookie.secure:true}") boolean secure,
                              @Value("${app.auth.refresh-cookie.same-site:Lax}") String sameSite,
                              @Value("${app.auth.refresh-cookie.path:/api/v1/auth}") String path) {
        this.secure = secure;
        this.sameSite = sameSite == null || sameSite.isBlank() ? "Lax" : sameSite.trim();
        this.path = path == null || path.isBlank() ? "/api/v1/auth" : path.trim();
    }

    public void write(HttpServletResponse response, String refreshToken) {
        response.addHeader(HttpHeaders.SET_COOKIE,
                build(refreshToken, Duration.ofMillis(JwtTokenProvider.REFRESH_TOKEN_TTL_MS)).toString());
    }

    public void clear(HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE, build("", Duration.ZERO).toString());
    }

    public Optional<String> read(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) return Optional.empty();
        return Arrays.stream(cookies)
                .filter(c -> NAME.equals(c.getName()))
                .map(Cookie::getValue)
                .filter(v -> v != null && !v.isBlank())
                .findFirst();
    }

    ResponseCookie build(String value, Duration maxAge) {
        return ResponseCookie.from(NAME, value)
                .httpOnly(true)
                .secure(secure)
                .sameSite(sameSite)
                .path(path)
                .maxAge(maxAge)
                .build();
    }
}
