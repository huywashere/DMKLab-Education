package com.example.learning.identity.controller;

import com.example.learning.identity.dto.AuthDto;
import com.example.learning.identity.entity.User;
import com.example.learning.identity.service.OAuthTokenVerifier;
import com.example.learning.identity.service.UserService;
import com.example.learning.platform.api.ApiResponse;
import java.util.UUID;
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

    @PostMapping("/register")
    @Operation(summary = "Đăng ký tài khoản mới và cấp JWT")
    public ResponseEntity<ApiResponse<AuthDto.AuthResponse>> register(@Valid @RequestBody AuthDto.RegisterRequest req,
                                                                      HttpServletResponse httpResponse) {
        User user = userService.register(req);
        String token = tokenProvider.generateToken(user);
        refreshTokenCookie.write(httpResponse, tokenProvider.generateRefreshToken(user));

        AuthDto.AuthResponse response = AuthDto.AuthResponse.builder()
                .accessToken(token)
                // Refresh token chỉ nằm trong cookie HttpOnly, không trả cho JavaScript.
                .refreshToken(null)
                .tokenType("Bearer")
                .expiresIn(tokenProvider.getExpirationMs())
                .user(userService.toDto(user))
                .build();

        return ResponseEntity.ok(ApiResponse.success("Đăng ký thành công!", response));
    }

    @PostMapping("/login")
    @Operation(summary = "Đăng nhập và nhận JWT Token bảo mật cao")
    public ResponseEntity<ApiResponse<AuthDto.AuthResponse>> login(@Valid @RequestBody AuthDto.LoginRequest req,
                                                                   HttpServletResponse httpResponse) {
        User user = userService.authenticate(req.getUsernameOrEmail(), req.getPassword());
        String token = tokenProvider.generateToken(user);
        refreshTokenCookie.write(httpResponse, tokenProvider.generateRefreshToken(user));

        AuthDto.AuthResponse response = AuthDto.AuthResponse.builder()
                .accessToken(token)
                // Refresh token chỉ nằm trong cookie HttpOnly, không trả cho JavaScript.
                .refreshToken(null)
                .tokenType("Bearer")
                .expiresIn(tokenProvider.getExpirationMs())
                .user(userService.toDto(user))
                .build();

        return ResponseEntity.ok(ApiResponse.success("Đăng nhập thành công!", response));
    }

    @PostMapping("/oauth/google")
    @Operation(summary = "Đăng nhập 1-Click bằng Google Workspace for Education (Email trường K-12)")
    public ResponseEntity<ApiResponse<AuthDto.OAuthAuthResponse>> loginWithGoogle(
            @Valid @RequestBody AuthDto.OAuthLoginRequest req, HttpServletResponse httpResponse) {
        req.setProvider("GOOGLE");
        return handleOAuthLogin(req, "Google Workspace for Education", httpResponse);
    }

    @PostMapping("/oauth/microsoft")
    @Operation(summary = "Đăng nhập 1-Click bằng Microsoft 365 Education")
    public ResponseEntity<ApiResponse<AuthDto.OAuthAuthResponse>> loginWithMicrosoft(
            @Valid @RequestBody AuthDto.OAuthLoginRequest req, HttpServletResponse httpResponse) {
        req.setProvider("MICROSOFT");
        return handleOAuthLogin(req, "Microsoft 365 Education", httpResponse);
    }

    @PostMapping("/oauth/callback")
    @Operation(summary = "Xử lý đăng nhập SSO đa nền tảng cho trường học K-12")
    public ResponseEntity<ApiResponse<AuthDto.OAuthAuthResponse>> loginWithOAuth(
            @Valid @RequestBody AuthDto.OAuthLoginRequest req, HttpServletResponse httpResponse) {
        String provider = (req.getProvider() != null) ? req.getProvider() : "SSO";
        return handleOAuthLogin(req, provider, httpResponse);
    }

    private ResponseEntity<ApiResponse<AuthDto.OAuthAuthResponse>> handleOAuthLogin(
            AuthDto.OAuthLoginRequest req, String providerTitle, HttpServletResponse httpResponse) {
        // Chỉ tin email trong token đã được nhà cung cấp xác minh, không tin email trình duyệt gửi lên.
        OAuthTokenVerifier.VerifiedIdentity identity = oauthTokenVerifier.verify(req.getProvider(), req.getToken());
        req.setEmail(identity.email());
        if (identity.name() != null) req.setFullName(identity.name());
        req.setAvatarUrl(identity.picture());

        String email = identity.email();
        boolean isNew = !userService.existsByEmail(email);

        User user = userService.registerOrLoginOAuth(req);
        if (!user.isActive()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN, "Tài khoản đã bị vô hiệu hóa.");
        }
        String token = tokenProvider.generateToken(user);
        refreshTokenCookie.write(httpResponse, tokenProvider.generateRefreshToken(user));

        String domain = email.contains("@") ? email.substring(email.indexOf("@") + 1) : "";

        AuthDto.OAuthAuthResponse response = AuthDto.OAuthAuthResponse.builder()
                .accessToken(token)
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
            @Valid @RequestBody AuthDto.ChangePasswordRequest req) {
        if (principal == null) {
            throw new RuntimeException("Chưa đăng nhập hoặc phiên làm việc đã hết hạn");
        }
        userService.changePassword(principal.getId(), req.getOldPassword(), req.getNewPassword());
        return ResponseEntity.ok(ApiResponse.success("Đổi mật khẩu thành công!"));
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
        User user = userFromRefreshToken(token);
        if (user == null) {
            refreshTokenCookie.clear(httpResponse);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(ApiResponse.error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."));
        }

        String newAccessToken = tokenProvider.generateToken(user);
        refreshTokenCookie.write(httpResponse, tokenProvider.generateRefreshToken(user));

        AuthDto.AuthResponse response = AuthDto.AuthResponse.builder()
                .accessToken(newAccessToken)
                .refreshToken(null)
                .tokenType("Bearer")
                .expiresIn(tokenProvider.getExpirationMs())
                .user(userService.toDto(user))
                .build();

        return ResponseEntity.ok(ApiResponse.success("Làm mới phiên đăng nhập thành công!", response));
    }

    /** Người dùng của refresh token hợp lệ: đúng loại REFRESH, chưa bị thu hồi, tài khoản còn hoạt động. */
    private User userFromRefreshToken(String token) {
        if (token == null || token.isBlank()) return null;
        if (!tokenProvider.validateToken(token) || !tokenProvider.isRefreshToken(token)) return null;
        try {
            UUID userId = tokenProvider.getUserIdFromToken(token);
            if (jwtBlacklistService.isTokenRevoked(token, userId, tokenProvider.getIssuedAtEpochSeconds(token))) {
                return null;
            }
            User user = userService.findById(userId);
            return user != null && user.isActive() ? user : null;
        } catch (RuntimeException e) {
            return null;
        }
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
        userService.resetPasswordWithOtp(req.getEmail(), req.getOtp(), req.getNewPassword());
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

    private void revokeQuietly(String token) {
        try {
            if (tokenProvider.validateToken(token)) {
                jwtBlacklistService.blacklistToken(token, tokenProvider.getExpirationEpochSeconds(token));
            }
        } catch (Exception ignored) {
            // token hỏng hoặc hết hạn: không còn dùng được, không cần thu hồi
        }
    }}
