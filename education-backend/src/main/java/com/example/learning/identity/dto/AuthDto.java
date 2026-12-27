package com.example.learning.identity.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public class AuthDto {

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LoginRequest {
        @NotBlank(message = "Tên đăng nhập hoặc email không được để trống")
        private String usernameOrEmail;

        @NotBlank(message = "Mật khẩu không được để trống")
        private String password;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RegisterRequest {
        @NotBlank(message = "Tên đăng nhập không được để trống")
        @Size(min = 3, max = 50, message = "Tên đăng nhập phải từ 3 đến 50 ký tự")
        private String username;

        @Email(message = "Email không hợp lệ")
        @NotBlank(message = "Email không được để trống")
        private String email;

        @NotBlank(message = "Mật khẩu không được để trống")
        @Size(min = 8, max = 72, message = "Mật khẩu phải từ 8 đến 72 ký tự")
        private String password;

        @NotBlank(message = "Họ và tên không được để trống")
        private String fullName;

        private String role = "STUDENT"; // STUDENT, TEACHER, PARENT

        /** Năm sinh của học sinh: dưới 16 tuổi cần email phụ huynh để xin đồng ý (Nghị định 13/2023). */
        private Integer birthYear;

        @Email(message = "Email phụ huynh không hợp lệ")
        private String parentEmail;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class AuthResponse {
        private String accessToken;
        private String refreshToken;
        private String tokenType;
        private long expiresIn;
        private UserDto user;
        /** true: mật khẩu đúng nhưng cần nhập mã 2FA; gửi mfaToken + mã tới /auth/2fa/login. */
        private boolean mfaRequired;
        private String mfaToken;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class OAuthLoginRequest {
        @NotBlank(message = "Nhà cung cấp OAuth không được để trống (GOOGLE hoặc MICROSOFT)")
        private String provider; // GOOGLE hoặc MICROSOFT

        @NotBlank(message = "Thiếu token đăng nhập từ nhà cung cấp SSO")
        private String token; // ID Token / Credential từ Google hoặc Microsoft

        /** Bỏ qua: backend chỉ dùng email nằm trong token đã xác minh. */
        @Email(message = "Email không đúng định dạng")
        private String email;

        private String fullName;
        private String avatarUrl;
        private String role; // STUDENT, TEACHER, PARENT
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class OAuthAuthResponse {
        private String accessToken;
        private String refreshToken;
        private String tokenType;
        private long expiresIn;
        private UserDto user;
        private boolean isNewUser;
        private String provider;
        private String schoolDomain;
        private boolean mfaRequired;
        private String mfaToken;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class UserDto {
        private String id;
        private String username;
        private String email;
        private String fullName;
        private String role;
        private String avatarUrl;
        private String bio;
        private int energyPoints;
        private int streakDays;
        private Instant createdAt;
        private boolean twoFactorEnabled;
        private boolean emailVerified;
        /** NOT_REQUIRED | PENDING | GRANTED | DENIED: trạng thái đồng ý của phụ huynh (Nghị định 13/2023). */
        private String consentStatus;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UpdateProfileRequest {
        @NotBlank(message = "Họ và tên không được để trống")
        private String fullName;
        private String avatarUrl;
        private String bio;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ChangePasswordRequest {
        @NotBlank(message = "Mật khẩu cũ không được để trống")
        private String oldPassword;

        @NotBlank(message = "Mật khẩu mới không được để trống")
        @Size(min = 8, max = 72, message = "Mật khẩu mới phải từ 8 đến 72 ký tự")
        private String newPassword;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RefreshTokenRequest {
        @NotBlank(message = "Refresh token không được để trống")
        private String refreshToken;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ForgotPasswordRequest {
        @NotBlank(message = "Email không được để trống")
        @Email(message = "Email không hợp lệ")
        private String email;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ResetPasswordRequest {
        @NotBlank(message = "Email không được để trống")
        @Email(message = "Email không hợp lệ")
        private String email;

        @NotBlank(message = "Mã xác thực OTP không được để trống")
        private String otp;

        @NotBlank(message = "Mật khẩu mới không được để trống")
        @Size(min = 8, max = 72, message = "Mật khẩu mới phải từ 8 đến 72 ký tự")
        private String newPassword;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SessionDto {
        private java.util.UUID id;
        private String userAgent;
        private String ipAddress;
        private Instant createdAt;
        private Instant lastUsedAt;
        private boolean current;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CodeRequest {
        @NotBlank(message = "Vui lòng nhập mã")
        @Size(max = 20)
        private String code;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TwoFactorLoginRequest {
        @NotBlank
        private String mfaToken;
        @NotBlank(message = "Vui lòng nhập mã xác thực")
        @Size(max = 20)
        private String code;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PasswordAndCodeRequest {
        @NotBlank(message = "Vui lòng nhập mật khẩu")
        private String password;
        @Size(max = 20)
        private String code;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TwoFactorSetupResponse {
        private String secret;
        private String otpauthUri;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ConsentDecisionRequest {
        @NotBlank
        private String token;
        private boolean approve;
    }}
