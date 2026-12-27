package com.example.learning.identity.controller;

import com.example.learning.audit.service.AuditService;
import com.example.learning.identity.dto.AuthDto;
import com.example.learning.identity.entity.User;
import com.example.learning.identity.service.OAuthTokenVerifier;
import com.example.learning.identity.service.SessionService;
import com.example.learning.identity.service.UserService;
import com.example.learning.platform.api.ApiResponse;
import java.util.List;
import java.util.UUID;
import com.example.learning.platform.security.ClientIp;
import com.example.learning.platform.security.JwtTokenProvider;
import com.example.learning.platform.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import com.example.learning.platform.security.RefreshTokenCookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import com.example.learning.platform.security.JwtBlacklistService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication & Profile", description = "Xác thực JWT & Quản lý Hồ sơ người dùng")
public class AuthController {

    private final UserService userService;
    private final JwtTokenProvider tokenProvider;
    private final JwtBlacklistService jwtBlacklistService;
    private final OAuthTokenVerifier oauthTokenVerifier;
    private final RefreshTokenCookie refreshTokenCookie;
    private final SessionService sessionService;
    private final AuditService auditService;
    private final com.example.learning.identity.service.TotpService totpService;
    private final com.example.learning.identity.service.AccountService accountService;

    @PostMapping("/register")
    @Operation(summary = "Đăng ký tài khoản mới và cấp JWT")
    public ResponseEntity<ApiResponse<AuthDto.AuthResponse>> register(@Valid @RequestBody AuthDto.RegisterRequest req,
                                                                      @RequestHeader(value = "User-Agent", required = false) String userAgent,
                                                                      HttpServletResponse httpResponse) {
        User user = userService.register(req);
        // Gửi email không được làm hỏng việc đăng ký: tài khoản đã tạo, người dùng có thể gửi lại mã sau.
        try {
            accountService.sendEmailVerificationCode(user);
            accountService.sendParentConsentRequest(user);
        } catch (RuntimeException e) {
            org.slf4j.LoggerFactory.getLogger(AuthController.class).warn("[REGISTER] Không gửi được email: {}", e.getMessage());
        }
        SessionService.Issued issued = sessionService.start(user, userAgent);
        auditService.logAction(user.getId(), "REGISTER", "AUTH", issued.sessionId().toString(), userAgent, ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Đăng ký thành công!", authResponse(issued, httpResponse)));
    }

    @PostMapping("/login")
    @Operation(summary = "Đăng nhập và nhận JWT Token bảo mật cao")
    public ResponseEntity<ApiResponse<AuthDto.AuthResponse>> login(@Valid @RequestBody AuthDto.LoginRequest req,
                                                                   @RequestHeader(value = "User-Agent", required = false) String userAgent,
                                                                   HttpServletResponse httpResponse) {
        User user;
        try {
            user = userService.authenticate(req.getUsernameOrEmail(), req.getPassword());
        } catch (RuntimeException e) {
            String who = req.getUsernameOrEmail().trim();
            auditService.logAction(null, "LOGIN_FAILED", "AUTH", null,
                    "Đăng nhập thất bại: " + (who.length() > 100 ? who.substring(0, 100) : who), ClientIp.current());
            throw e;
        }
        if (user.isTotpEnabled()) {
            // Mật khẩu đúng nhưng chưa cấp phiên: còn bước nhập mã từ ứng dụng Authenticator.
            return ResponseEntity.ok(ApiResponse.success("Nhập mã xác thực 2 lớp để hoàn tất đăng nhập.",
                    AuthDto.AuthResponse.builder().mfaRequired(true).mfaToken(tokenProvider.generateMfaToken(user)).build()));
        }
        SessionService.Issued issued = sessionService.start(user, userAgent);
        auditService.logAction(user.getId(), "LOGIN_SUCCESS", "AUTH", issued.sessionId().toString(), userAgent, ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Đăng nhập thành công!", authResponse(issued, httpResponse)));
    }

    @PostMapping("/oauth/google")
    @Operation(summary = "Đăng nhập 1-Click bằng Google Workspace for Education (Email trường K-12)")
    public ResponseEntity<ApiResponse<AuthDto.OAuthAuthResponse>> loginWithGoogle(
            @Valid @RequestBody AuthDto.OAuthLoginRequest req,
            @RequestHeader(value = "User-Agent", required = false) String userAgent,
            HttpServletResponse httpResponse) {
        req.setProvider("GOOGLE");
        return handleOAuthLogin(req, "Google Workspace for Education", userAgent, httpResponse);
    }

    @PostMapping("/oauth/microsoft")
    @Operation(summary = "Đăng nhập 1-Click bằng Microsoft 365 Education")
    public ResponseEntity<ApiResponse<AuthDto.OAuthAuthResponse>> loginWithMicrosoft(
            @Valid @RequestBody AuthDto.OAuthLoginRequest req,
            @RequestHeader(value = "User-Agent", required = false) String userAgent,
            HttpServletResponse httpResponse) {
        req.setProvider("MICROSOFT");
        return handleOAuthLogin(req, "Microsoft 365 Education", userAgent, httpResponse);
    }

    @PostMapping("/oauth/callback")
    @Operation(summary = "Xử lý đăng nhập SSO đa nền tảng cho trường học K-12")
    public ResponseEntity<ApiResponse<AuthDto.OAuthAuthResponse>> loginWithOAuth(
            @Valid @RequestBody AuthDto.OAuthLoginRequest req,
            @RequestHeader(value = "User-Agent", required = false) String userAgent,
            HttpServletResponse httpResponse) {
        String provider = (req.getProvider() != null) ? req.getProvider() : "SSO";
        return handleOAuthLogin(req, provider, userAgent, httpResponse);
    }

    private ResponseEntity<ApiResponse<AuthDto.OAuthAuthResponse>> handleOAuthLogin(
            AuthDto.OAuthLoginRequest req, String providerTitle, String userAgent, HttpServletResponse httpResponse) {
        // Chỉ tin email trong token đã được nhà cung cấp xác minh, không tin email trình duyệt gửi lên.
        OAuthTokenVerifier.VerifiedIdentity identity = oauthTokenVerifier.verify(req.getProvider(), req.getToken());
        req.setEmail(identity.email());
        if (identity.name() != null) req.setFullName(identity.name());
        req.setAvatarUrl(identity.picture());

        String email = identity.email();
        boolean isNew = !userService.existsByEmail(email);

        boolean claimsUnverified = userService.isUnverifiedAccount(email);
        User user = userService.registerOrLoginOAuth(req);
        // Phiên của người đã đăng ký trước bằng email này (không phải chủ email) phải bị đăng xuất.
        if (claimsUnverified) sessionService.revokeAll(user.getId(), null);
        if (!user.isActive()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN, "Tài khoản đã bị vô hiệu hóa.");
        }
        if (user.isTotpEnabled()) {
            return ResponseEntity.ok(ApiResponse.success("Nhập mã xác thực 2 lớp để hoàn tất đăng nhập.",
                    AuthDto.OAuthAuthResponse.builder().mfaRequired(true).mfaToken(tokenProvider.generateMfaToken(user))
                            .provider(req.getProvider()).build()));
        }
        SessionService.Issued issued = sessionService.start(user, userAgent);
        refreshTokenCookie.write(httpResponse, issued.refreshToken());
        auditService.logAction(user.getId(), "LOGIN_SUCCESS", "AUTH", issued.sessionId().toString(),
                "SSO " + req.getProvider() + " · " + userAgent, ClientIp.current());

        String domain = email.contains("@") ? email.substring(email.indexOf("@") + 1) : "";

        AuthDto.OAuthAuthResponse response = AuthDto.OAuthAuthResponse.builder()
                .accessToken(issued.accessToken())
                // Refresh token chỉ nằm trong cookie HttpOnly, không trả cho JavaScript.
                .refreshToken(null)
                .tokenType("Bearer")
                .expiresIn(tokenProvider.getExpirationMs())
                .user(userService.toDto(user))
                .isNewUser(isNew)
                .provider(req.getProvider())
                .schoolDomain(domain)
                .build();

        String msg = isNew
                ? "Chào mừng bạn! Tài khoản trường học (" + domain + ") đã được kích hoạt thành công qua " + providerTitle + "."
                : "Đăng nhập thành công qua " + providerTitle + "!";

        return ResponseEntity.ok(ApiResponse.success(msg, response));
    }

    @PostMapping("/2fa/login")
    @Operation(summary = "Bước 2 của đăng nhập: nhập mã Authenticator hoặc mã dự phòng")
    public ResponseEntity<ApiResponse<AuthDto.AuthResponse>> loginSecondFactor(@Valid @RequestBody AuthDto.TwoFactorLoginRequest req,
                                                                               @RequestHeader(value = "User-Agent", required = false) String userAgent,
                                                                               HttpServletResponse httpResponse) {
        UUID userId = tokenProvider.getUserIdFromMfaToken(req.getMfaToken());
        // Token MFA dùng một lần: đã đổi được phiên thì không dùng lại được.
        if (userId == null || jwtBlacklistService.isTokenRevoked(req.getMfaToken(), null, null)) {
            throw new RuntimeException("Phiên đăng nhập đã hết hạn. Vui lòng nhập lại mật khẩu.");
        }
        User user = userService.findById(userId);
        if (!user.isActive()) throw new RuntimeException("Tài khoản đã bị vô hiệu hóa");
        totpService.requireCode(user, req.getCode());
        jwtBlacklistService.blacklistToken(req.getMfaToken(), tokenProvider.getExpirationEpochSeconds(req.getMfaToken()));
        SessionService.Issued issued = sessionService.start(user, userAgent);
        auditService.logAction(user.getId(), "LOGIN_SUCCESS", "AUTH", issued.sessionId().toString(), "2FA · " + userAgent, ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Đăng nhập thành công!", authResponse(issued, httpResponse)));
    }

    @GetMapping("/me")
    @Operation(summary = "Lấy thông tin hồ sơ của tài khoản đang đăng nhập", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<AuthDto.UserDto>> getMyProfile(
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            throw new RuntimeException("Chưa đăng nhập hoặc phiên làm việc đã hết hạn");
        }
        return ResponseEntity.ok(ApiResponse.success(userService.getUserProfile(principal.getId())));
    }

    @PutMapping("/profile")
    @Operation(summary = "Cập nhật hồ sơ cá nhân", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<AuthDto.UserDto>> updateProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AuthDto.UpdateProfileRequest req) {
        if (principal == null) {
            throw new RuntimeException("Chưa đăng nhập hoặc phiên làm việc đã hết hạn");
        }
        return ResponseEntity.ok(ApiResponse.success("Cập nhật hồ sơ thành công",
                userService.updateProfile(principal.getId(), req)));
    }

    @PostMapping("/change-password")
    @Operation(summary = "Đổi mật khẩu bảo mật", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<String>> changePassword(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = "Authorization", required = false) String bearerToken,
            @Valid @RequestBody AuthDto.ChangePasswordRequest req) {
        if (principal == null) {
            throw new RuntimeException("Chưa đăng nhập hoặc phiên làm việc đã hết hạn");
        }
        userService.changePassword(principal.getId(), req.getOldPassword(), req.getNewPassword());
        // Mật khẩu cũ có thể đã lộ: đăng xuất mọi thiết bị khác, giữ thiết bị đang dùng.
        int others = sessionService.revokeAll(principal.getId(), currentSessionId(bearerToken));
        auditService.logAction(principal.getId(), "PASSWORD_CHANGED", "AUTH", null,
                "Đã đăng xuất " + others + " thiết bị khác", ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Đổi mật khẩu thành công! Các thiết bị khác đã được đăng xuất."));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Làm mới access token bằng refresh token trong cookie HttpOnly (xoay vòng refresh token)")
    public ResponseEntity<ApiResponse<AuthDto.AuthResponse>> refreshToken(
            @RequestBody(required = false) AuthDto.RefreshTokenRequest req,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        // Ưu tiên cookie; vẫn nhận refresh token trong body cho client cũ / ứng dụng không dùng cookie.
        String token = refreshTokenCookie.read(httpRequest)
                .orElse(req != null ? req.getRefreshToken() : null);
        SessionService.Issued issued = sessionService.refresh(token);
        if (issued == null) {
            refreshTokenCookie.clear(httpResponse);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(ApiResponse.error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."));
        }
        return ResponseEntity.ok(ApiResponse.success("Làm mới phiên đăng nhập thành công!", authResponse(issued, httpResponse)));
    }

    @GetMapping("/sessions")
    @Operation(summary = "Các thiết bị đang đăng nhập", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<List<AuthDto.SessionDto>>> listSessions(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = "Authorization", required = false) String bearerToken) {
        UUID current = currentSessionId(bearerToken);
        List<AuthDto.SessionDto> sessions = sessionService.activeSessions(principal.getId()).stream()
                .map(s -> AuthDto.SessionDto.builder()
                        .id(s.getId())
                        .userAgent(s.getUserAgent())
                        .ipAddress(s.getIpAddress())
                        .createdAt(s.getCreatedAt())
                        .lastUsedAt(s.getLastUsedAt())
                        .current(s.getId().equals(current))
                        .build())
                .toList();
        return ResponseEntity.ok(ApiResponse.success(sessions));
    }

    @DeleteMapping("/sessions/{sessionId}")
    @Operation(summary = "Đăng xuất một thiết bị", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<String>> revokeSession(
            @AuthenticationPrincipal UserPrincipal principal, @PathVariable UUID sessionId) {
        if (!sessionService.revokeOwned(principal.getId(), sessionId)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiResponse.error("Không tìm thấy phiên đăng nhập."));
        }
        auditService.logAction(principal.getId(), "SESSION_REVOKED", "AUTH_SESSION", sessionId.toString(), null, ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Đã đăng xuất thiết bị."));
    }

    @PostMapping("/sessions/revoke-others")
    @Operation(summary = "Đăng xuất mọi thiết bị khác", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<String>> revokeOtherSessions(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = "Authorization", required = false) String bearerToken) {
        int count = sessionService.revokeAll(principal.getId(), currentSessionId(bearerToken));
        auditService.logAction(principal.getId(), "SESSION_REVOKED", "AUTH_SESSION", null,
                "Đăng xuất " + count + " thiết bị khác", ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Đã đăng xuất " + count + " thiết bị khác."));
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "Yêu cầu cấp mã OTP đặt lại mật khẩu qua email")
    public ResponseEntity<ApiResponse<java.util.Map<String, String>>> forgotPassword(
            @Valid @RequestBody AuthDto.ForgotPasswordRequest req) {
        userService.requestPasswordReset(req.getEmail());
        // Cùng một câu trả lời dù email có tồn tại hay không; mã OTP chỉ nằm trong email.
        java.util.Map<String, String> data = java.util.Map.of(
                "email", req.getEmail(),
                "message", "Nếu email này có tài khoản, mã OTP đã được gửi tới hộp thư (hiệu lực 15 phút)."
        );
        return ResponseEntity.ok(ApiResponse.success(data));
    }

    @PostMapping("/reset-password")
    @Operation(summary = "Xác nhận mã OTP và đặt mật khẩu mới")
    public ResponseEntity<ApiResponse<String>> resetPassword(
            @Valid @RequestBody AuthDto.ResetPasswordRequest req) {
        UUID userId = userService.resetPasswordWithOtp(req.getEmail(), req.getOtp(), req.getNewPassword());
        // Đặt lại mật khẩu = có thể đã mất tài khoản: đăng xuất mọi thiết bị.
        sessionService.revokeAll(userId, null);
        auditService.logAction(userId, "PASSWORD_RESET", "AUTH", null, null, ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Đặt lại mật khẩu thành công! Vui lòng đăng nhập với mật khẩu mới."));
    }

    @PostMapping("/logout")
    @Operation(summary = "Đăng xuất: thu hồi access token, refresh token và xóa cookie phiên")
    public ResponseEntity<ApiResponse<String>> logout(
            @RequestHeader(value = "Authorization", required = false) String bearerToken,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        if (bearerToken != null && bearerToken.startsWith("Bearer ")) {
            revokeQuietly(bearerToken.substring(7));
        }
        refreshTokenCookie.read(httpRequest).ifPresent(this::revokeQuietly);
        refreshTokenCookie.clear(httpResponse);
        return ResponseEntity.ok(ApiResponse.success("Đăng xuất thành công. Phiên làm việc đã được thu hồi an toàn."));
    }

    private AuthDto.AuthResponse authResponse(SessionService.Issued issued, HttpServletResponse httpResponse) {
        refreshTokenCookie.write(httpResponse, issued.refreshToken());
        return AuthDto.AuthResponse.builder()
                .accessToken(issued.accessToken())
                // Refresh token chỉ nằm trong cookie HttpOnly, không trả cho JavaScript.
                .refreshToken(null)
                .tokenType("Bearer")
                .expiresIn(tokenProvider.getExpirationMs())
                .user(userService.toDto(issued.user()))
                .build();
    }

    private UUID currentSessionId(String bearerToken) {
        if (bearerToken == null || !bearerToken.startsWith("Bearer ")) return null;
        try {
            return tokenProvider.getSessionIdFromToken(bearerToken.substring(7));
        } catch (RuntimeException e) {
            return null;
        }
    }

    /** Thu hồi token và cả phiên (thiết bị) mà token thuộc về. */
    private void revokeQuietly(String token) {
        try {
            if (tokenProvider.validateToken(token)) {
                jwtBlacklistService.blacklistToken(token, tokenProvider.getExpirationEpochSeconds(token));
                UUID sessionId = tokenProvider.getSessionIdFromToken(token);
                if (sessionId != null) sessionService.revokeOwned(tokenProvider.getUserIdFromToken(token), sessionId);
            }
        } catch (Exception ignored) {
            // token hỏng hoặc hết hạn: không còn dùng được, không cần thu hồi
        }
    }
}
