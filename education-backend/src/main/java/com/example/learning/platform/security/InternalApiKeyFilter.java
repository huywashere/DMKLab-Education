package com.example.learning.platform.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.env.Environment;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.UrlPathHelper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

/**
 * API /api/v1/internal/** chỉ cho dịch vụ nội bộ (worker Go) có khoá X-Internal-Api-Key.
 * Khoá đúng thì request mang quyền ROLE_INTERNAL, và WebSecurityConfig đòi đúng quyền đó: nếu bộ lọc này có sót
 * một đường dẫn nào, Spring Security vẫn chặn.
 */
@Component
public class InternalApiKeyFilter extends OncePerRequestFilter {
    private final Environment environment;

    public InternalApiKeyFilter(Environment environment) {
        this.environment = environment;
    }

    /** Đường dẫn đã giải mã (%69nternal → internal) và bỏ ";...": đúng đường dẫn Spring dùng để chọn controller. */
    public static String path(HttpServletRequest request) {
        return UrlPathHelper.defaultInstance.getPathWithinApplication(request);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !path(request).startsWith("/api/v1/internal/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String expected = environment.getProperty("INTERNAL_API_KEY");
        String supplied = request.getHeader("X-Internal-Api-Key");
        if (expected == null || expected.isBlank() || supplied == null
                || !MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
                supplied.getBytes(StandardCharsets.UTF_8))) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                "internal-service", null, List.of(new SimpleGrantedAuthority("ROLE_INTERNAL"))));
        filterChain.doFilter(request, response);
    }
}
