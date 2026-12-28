package com.example.learning.identity.controller;

import com.example.learning.identity.dto.AuthDto;
import com.example.learning.identity.entity.User;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.identity.service.UserService;
import com.example.learning.platform.ratelimit.RateLimitPolicy;
import com.example.learning.platform.ratelimit.RateLimitResult;
import com.example.learning.platform.ratelimit.RateLimiterService;
import com.example.learning.platform.security.JwtBlacklistService;
import com.example.learning.platform.security.JwtTokenProvider;
import com.example.learning.platform.security.RefreshTokenCookie;
import jakarta.servlet.http.Cookie;
import org.mockito.Spy;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
@DisplayName("Security & Integration Test: Brute-Force, Silent Refresh Token & OTP Reset")
class AuthBruteForceAndOtpTest {

    private MockMvc mockMvc;

    @Mock
    private UserService userService;

    @Mock
    private JwtTokenProvider tokenProvider;

    @Mock
    private JwtBlacklistService jwtBlacklistService;

    @Spy
    private RefreshTokenCookie refreshTokenCookie = new RefreshTokenCookie(true, "Lax", "/api/v1/auth");

    @Mock
    private com.example.learning.identity.service.SessionService sessionService;

    @Mock
    private com.example.learning.audit.service.AuditService auditService;

    @InjectMocks
    private AuthController authController;

    private RateLimiterService rateLimiterService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(authController).build();
        rateLimiterService = new RateLimiterService();
    }

    @Test
    @DisplayName("Bảo vệ chống Brute-Force: Quá 5 lần thử đăng nhập phải bị khóa (HTTP 429)")
    void shouldLockoutAfterExceedingLoginAttempts() {
        String attackerIp = "192.168.1.99";
        RateLimitPolicy policy = RateLimitPolicy.AUTH_LOGIN;

        // Dùng hết hạn mức của chính sách
        for (int i = 1; i <= policy.getMaxRequests(); i++) {
            RateLimitResult r = rateLimiterService.checkRateLimit(policy, attackerIp);
            assertTrue(r.isAllowed(), "Lần thử #" + i + " vẫn được ghi nhận");
        }

        // Lần thử thứ 6 phải bị chặn ngay
        RateLimitResult blocked = rateLimiterService.checkRateLimit(policy, attackerIp);
        assertFalse(blocked.isAllowed(), "Lần thử thứ 6 phải bị khóa");
        assertTrue(blocked.getRetryAfterSeconds() > 0, "Phải có thời gian chờ (Retry-After)");
        assertEquals(0, blocked.getRemainingRequests());
    }

    @Test
    @DisplayName("Silent Refresh Token: Gửi refresh token hợp lệ phải nhận access token mới")
    void shouldRefreshAccessTokenSuccessfully() throws Exception {
        UUID userId = UUID.randomUUID();
        AuthDto.RefreshTokenRequest req = new AuthDto.RefreshTokenRequest();
        req.setRefreshToken("valid.refresh.token.string");

        User mockUser = User.builder()
                .id(userId)
                .username("student_an")
                .email("an.student@dmklab.edu.vn")
                .fullName("Trần Văn An")
                .role(UserRole.STUDENT)
                .build();

        AuthDto.UserDto userDto = AuthDto.UserDto.builder()
                .id(mockUser.getId().toString())
                .username("student_an")
                .email("an.student@dmklab.edu.vn")
                .fullName("Trần Văn An")
                .role("STUDENT")
                .build();

        when(sessionService.refresh("valid.refresh.token.string")).thenReturn(new com.example.learning.identity.service.SessionService.Issued(
                mockUser, UUID.randomUUID(), "new.refreshed.access.token", "rotated.refresh.token"));
        when(tokenProvider.getExpirationMs()).thenReturn(1800000L);
        when(userService.toDto(mockUser)).thenReturn(userDto);

        // Refresh token đến từ cookie HttpOnly; refresh token mới chỉ được trả lại qua cookie.
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .cookie(new Cookie(RefreshTokenCookie.NAME, "valid.refresh.token.string")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").value("new.refreshed.access.token"))
                .andExpect(jsonPath("$.data.refreshToken").doesNotExist())
                .andExpect(jsonPath("$.data.user.username").value("student_an"))
                .andExpect(header().string("Set-Cookie", allOf(
                        containsString(RefreshTokenCookie.NAME + "=rotated.refresh.token"),
                        containsString("HttpOnly"), containsString("Secure"),
                        containsString("SameSite=Lax"), containsString("Path=/api/v1/auth"))));
    }

    @Test
    @DisplayName("Refresh: token không còn hiệu lực (SessionService trả null) -> 401 và cookie bị xóa")
    void shouldRejectInvalidRefreshToken() throws Exception {
        // Các trường hợp cụ thể (access token, đã thu hồi, tài khoản khóa, dùng lại token cũ) nằm ở SessionServiceTest.
        mockMvc.perform(post("/api/v1/auth/refresh").cookie(new Cookie(RefreshTokenCookie.NAME, "revoked.refresh")))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("Set-Cookie", containsString("Max-Age=0")));
        mockMvc.perform(post("/api/v1/auth/refresh")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Quên mật khẩu & OTP: mã chỉ gửi qua email, không bao giờ nằm trong phản hồi")
    void shouldGenerateOtpAndResetPassword() throws Exception {
        String email = "an.student@dmklab.edu.vn";

        AuthDto.ForgotPasswordRequest forgotReq = new AuthDto.ForgotPasswordRequest();
        forgotReq.setEmail(email);

        mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(forgotReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.otp").doesNotExist());
        verify(userService).requestPasswordReset(email);

        // Bước 2: Reset mật khẩu với mã OTP
        AuthDto.ResetPasswordRequest resetReq = new AuthDto.ResetPasswordRequest();
        resetReq.setEmail(email);
        resetReq.setOtp("849201");
        resetReq.setNewPassword("NewSecurePassword2026!");

        when(userService.resetPasswordWithOtp(email, "849201", "NewSecurePassword2026!")).thenReturn(UUID.randomUUID());

        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(resetReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        verify(userService, times(1)).resetPasswordWithOtp(email, "849201", "NewSecurePassword2026!");
    }
}
