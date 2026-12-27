package com.example.learning.platform.config;

import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.security.JwtAuthenticationFilter;
import com.example.learning.platform.security.InternalApiKeyFilter;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.example.learning.platform.ratelimit.RateLimitingFilter;

import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity(prePostEnabled = true)
@RequiredArgsConstructor
public class WebSecurityConfig {

    @Value("${app.cors.allowed-origins:http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,https://*.dmklab.edu.vn,https://dmklab.edu.vn}")
    private String allowedOrigins;

    private final RateLimitingFilter rateLimitingFilter;
    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final InternalApiKeyFilter internalApiKeyFilter;

    @Value("${FRONTEND_ORIGINS:http://localhost:3000}")
    private String frontendOrigins;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf.disable()) // Stateless REST API
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(exceptions -> exceptions
                .authenticationEntryPoint((request, response, authException) -> {
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    response.setCharacterEncoding("UTF-8");
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    ApiResponse<?> apiResponse = ApiResponse.error("Yêu cầu xác thực: Vui lòng đăng nhập hoặc cung cấp JWT hợp lệ.");
                    response.getWriter().write(new ObjectMapper().writeValueAsString(apiResponse));
                })
            )
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/v1/auth/login", "/api/v1/auth/register", "/api/v1/auth/refresh", "/api/v1/auth/forgot-password", "/api/v1/auth/reset-password", "/api/v1/auth/oauth/**", "/api/v1/auth/logout",
                        "/api/v1/auth/2fa/login", "/api/v1/auth/consent", "/api/v1/auth/consent/**").permitAll()
                // Gửi email đi bằng tài khoản Resend/SMTP của hệ thống: không được mở công khai,
                // nếu không ai cũng gửi được email tới địa chỉ bất kỳ (open relay).
                // Các API này gửi email tới địa chỉ và nội dung do người gọi chọn; ai cũng tự đăng ký được vai trò giáo viên,
                // nên chỉ admin được gọi (nếu không sẽ thành công cụ gửi thư lừa đảo mang tên DMKLab).
                .requestMatchers("/api/v1/notifications/**").hasAnyRole("ADMIN", "SUPER_ADMIN")
                .requestMatchers("/api/v1/public/**").permitAll()
                // Lỗi phân quyền được chuyển tới /error; mở nó để người đã đăng nhập nhận 403 thay vì 401.
                .requestMatchers("/error").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/grades/**", "/api/v1/subjects/**", "/api/v1/courses/**", "/api/v1/lessons/**", "/api/v1/quizzes/**", "/api/v1/catalog/**").permitAll()
                // Đáp án không còn gửi xuống trình duyệt, nên khách cũng phải nộp lên server để được chấm (không cộng điểm).
                .requestMatchers(HttpMethod.POST, "/api/v1/lessons/*/quiz/submit").permitAll()
                // Quyền ROLE_INTERNAL chỉ InternalApiKeyFilter cấp, khi khoá X-Internal-Api-Key đúng.
                .requestMatchers("/api/v1/internal/**").hasRole("INTERNAL")
                .requestMatchers("/api/v1/admin/**").hasAnyRole("ADMIN", "SUPER_ADMIN")
                // Khách chưa đăng nhập được hỏi gia sư (giới hạn theo IP, không lưu lịch sử) và xem danh sách model.
                // Các API AI khác (lịch sử phiên, trợ lý quản trị) vẫn cần đăng nhập.
                .requestMatchers(HttpMethod.POST, "/api/v1/ai/learning/chat", "/api/v1/ai/learning/chat/stream").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/ai/models").permitAll()
                .requestMatchers("/api/v1/ai/admin/chat").hasAnyRole("TEACHER", "ADMIN", "SUPER_ADMIN")
                .requestMatchers("/api/v1/ai/**", "/api/v1/progress/**").authenticated()
                .requestMatchers("/swagger-ui/**", "/v3/api-docs/**", "/swagger-ui.html").permitAll()
                .requestMatchers("/actuator/health", "/actuator/health/**", "/actuator/info").permitAll()
                // Số liệu nội bộ chỉ cho Prometheus trong mạng Docker/máy chủ (Nginx không chuyển /actuator ra ngoài).
                .requestMatchers("/actuator/**").access(new org.springframework.security.web.access.expression.WebExpressionAuthorizationManager(
                        "hasIpAddress('127.0.0.1') or hasIpAddress('::1') or hasIpAddress('10.0.0.0/8')"
                                + " or hasIpAddress('172.16.0.0/12') or hasIpAddress('192.168.0.0/16')"))
                .requestMatchers("/api/v1/auth/me", "/api/v1/auth/profile", "/api/v1/auth/change-password").authenticated()
                .anyRequest().authenticated()
            )
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(internalApiKeyFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(rateLimitingFilter, org.springframework.security.web.authentication.logout.LogoutFilter.class)
            .headers(headers -> headers
                .frameOptions(frame -> frame.sameOrigin())
                .contentTypeOptions(content -> {})
                .httpStrictTransportSecurity(hsts -> hsts
                    .includeSubDomains(true)
                    .maxAgeInSeconds(63072000)
                    .preload(true)
                )
                .contentSecurityPolicy(csp -> csp
                    .policyDirectives("default-src 'self'; frame-ancestors 'self'; object-src 'none'")
                )
                .referrerPolicy(referrer -> referrer
                    .policy(org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN)
                )
                .permissionsPolicy(permissions -> permissions
                    .policy("camera=(self), microphone=(self), geolocation=(), browsing-topics=()")
                )
            );

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        // Gộp app.cors.allowed-origins (cho phép mẫu *.dmklab.edu.vn) với FRONTEND_ORIGINS
        List<String> origins = java.util.stream.Stream.concat(
                        java.util.Arrays.stream(allowedOrigins.split(",")),
                        java.util.Arrays.stream(frontendOrigins.split(",")))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .distinct()
                .toList();
        config.setAllowedOriginPatterns(origins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"));
        config.setAllowedHeaders(List.of("*"));
        // Cho phép gửi cookie dmk_refresh (HttpOnly) khi frontend gọi /auth/refresh và /auth/logout.
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    public OpenAPI customOpenAPI() {
        final String securitySchemeName = "bearerAuth";
        return new OpenAPI()
                .info(new Info()
                        .title("K-12 DMKLab Education Platform API")
                        .description("REST API nền tảng giáo dục trực tuyến K-12 tích hợp xác thực JWT bảo mật cao")
                        .version("1.0.0"))
                .addSecurityItem(new SecurityRequirement().addList(securitySchemeName))
                .components(new Components()
                        .addSecuritySchemes(securitySchemeName,
                                new SecurityScheme()
                                        .name(securitySchemeName)
                                        .type(SecurityScheme.Type.HTTP)
                                        .scheme("bearer")
                                        .bearerFormat("JWT")));
    }
}
