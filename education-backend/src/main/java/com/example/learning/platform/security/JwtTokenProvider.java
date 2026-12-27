package com.example.learning.platform.security;

import com.example.learning.identity.entity.User;
import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;

@Slf4j
@Component
public class JwtTokenProvider {

    /** Refresh token sống 7 ngày (cũng là Max-Age của cookie dmk_refresh). */
    public static final long REFRESH_TOKEN_TTL_MS = 7L * 24 * 60 * 60 * 1000;

    private final SecretKey key;
    private final long expirationMs;

    public JwtTokenProvider(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms:86400000}") long expirationMs) {
        if (secret.length() < 64) {
            throw new IllegalArgumentException("JWT_SECRET phải có ít nhất 64 ký tự");
        }
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
    }

    /** Access token gắn id phiên (sid) để đăng xuất một thiết bị là chặn luôn access token của thiết bị đó. */
    public String generateToken(User user, UUID sessionId) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + expirationMs);

        return Jwts.builder()
                .subject(user.getId().toString())
                .claim("type", "ACCESS")
                .claim("username", user.getUsername())
                .claim("email", user.getEmail())
                .claim("fullName", user.getFullName())
                .claim("role", user.getRole().name())
                .claim("sid", sessionId.toString())
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(key)
                .compact();
    }

    public String generateRefreshToken(User user, UUID sessionId, UUID jti) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + REFRESH_TOKEN_TTL_MS);

        return Jwts.builder()
                .subject(user.getId().toString())
                .claim("type", "REFRESH")
                .claim("username", user.getUsername())
                .claim("sid", sessionId.toString())
                .id(jti.toString())
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(key)
                .compact();
    }

    /** Token tạm 5 phút giữa bước mật khẩu và bước nhập mã 2FA: chỉ dùng được ở /auth/2fa/login. */
    public String generateMfaToken(User user) {
        Date now = new Date();
        return Jwts.builder()
                .subject(user.getId().toString())
                .claim("type", "MFA")
                .id(UUID.randomUUID().toString())
                .issuedAt(now)
                .expiration(new Date(now.getTime() + 5 * 60 * 1000))
                .signWith(key)
                .compact();
    }

    /** UserId của token MFA hợp lệ; null nếu sai loại, sai chữ ký hoặc hết hạn. */
    public UUID getUserIdFromMfaToken(String token) {
        try {
            Claims claims = getClaimsFromToken(token);
            return "MFA".equals(claims.get("type", String.class)) ? UUID.fromString(claims.getSubject()) : null;
        } catch (Exception e) {
            return null;
        }
    }

    /** Access token: chữ ký hợp lệ, chưa hết hạn và đúng loại ACCESS (refresh/MFA token không được dùng để gọi API). */
    public boolean isAccessToken(String token) {
        try {
            Claims claims = getClaimsFromToken(token);
            return "ACCESS".equals(claims.get("type", String.class));
        } catch (Exception e) {
            return false;
        }
    }

    public boolean isRefreshToken(String token) {
        try {
            Claims claims = getClaimsFromToken(token);
            return "REFRESH".equals(claims.get("type", String.class));
        } catch (Exception e) {
            return false;
        }
    }

    public boolean validateToken(String token) {
        try {
            Jwts.parser()
                    .verifyWith(key)
                    .build()
                    .parseSignedClaims(token);
            return true;
        } catch (SecurityException | MalformedJwtException e) {
            log.warn("Chữ ký JWT không hợp lệ: {}", e.getMessage());
        } catch (ExpiredJwtException e) {
            log.warn("Mã JWT đã hết hạn: {}", e.getMessage());
        } catch (UnsupportedJwtException e) {
            log.warn("Mã JWT không được hỗ trợ: {}", e.getMessage());
        } catch (IllegalArgumentException e) {
            log.warn("Chuỗi JWT rỗng hoặc không hợp lệ: {}", e.getMessage());
        }
        return false;
    }

    public Claims getClaimsFromToken(String token) {
        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public UUID getUserIdFromToken(String token) {
        Claims claims = getClaimsFromToken(token);
        return UUID.fromString(claims.getSubject());
    }

    /** Id phiên trong token; null với token cấp trước khi có phiên đăng nhập. */
    public UUID getSessionIdFromToken(String token) {
        String sid = getClaimsFromToken(token).get("sid", String.class);
        return sid != null ? UUID.fromString(sid) : null;
    }

    public String getUsernameFromToken(String token) {
        Claims claims = getClaimsFromToken(token);
        return claims.get("username", String.class);
    }

    public String getRoleFromToken(String token) {
        Claims claims = getClaimsFromToken(token);
        return claims.get("role", String.class);
    }

    public long getExpirationEpochSeconds(String token) {
        Claims claims = getClaimsFromToken(token);
        Date expiration = claims.getExpiration();
        return expiration != null ? expiration.getTime() / 1000 : 0;
    }

    public long getIssuedAtEpochSeconds(String token) {
        Claims claims = getClaimsFromToken(token);
        Date issuedAt = claims.getIssuedAt();
        return issuedAt != null ? issuedAt.getTime() / 1000 : 0;
    }

    public long getExpirationMs() {
        return expirationMs;
    }
}
