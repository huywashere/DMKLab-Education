package com.example.learning.identity.controller;

import com.example.learning.audit.service.AuditService;
import com.example.learning.identity.dto.AuthDto;
import com.example.learning.identity.entity.User;
import com.example.learning.identity.service.AccountService;
import com.example.learning.identity.service.SessionService;
import com.example.learning.identity.service.TotpService;
import com.example.learning.identity.service.UserService;
import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.security.ClientIp;
import com.example.learning.platform.security.RefreshTokenCookie;
import com.example.learning.platform.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Bảo mật và quyền của chủ tài khoản: 2FA, xác minh email, đồng ý của phụ huynh, tải dữ liệu, xoá tài khoản. */
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(name = "Account Security", description = "Xác thực 2 lớp, xác minh email, đồng ý của phụ huynh, dữ liệu cá nhân")
public class AccountSecurityController {

    private final UserService userService;
    private final TotpService totpService;
    private final AccountService accountService;
    private final SessionService sessionService;
    private final AuditService auditService;
    private final RefreshTokenCookie refreshTokenCookie;

    private User me(UserPrincipal principal) {
        if (principal == null) throw new RuntimeException("Chưa đăng nhập hoặc phiên làm việc đã hết hạn");
        return userService.findById(principal.getId());
    }

    // ---------- Xác thực 2 lớp ----------

    @GetMapping("/2fa/status")
    @Operation(summary = "Trạng thái xác thực 2 lớp")
    public ResponseEntity<ApiResponse<Map<String, Object>>> twoFactorStatus(@AuthenticationPrincipal UserPrincipal principal) {
        User user = me(principal);
        return ResponseEntity.ok(ApiResponse.success(Map.of(
                "enabled", user.isTotpEnabled(),
                "remainingRecoveryCodes", totpService.remainingRecoveryCodes(user))));
    }

    @PostMapping("/2fa/setup")
    @Operation(summary = "Tạo bí mật 2FA mới để quét vào ứng dụng Authenticator")
    public ResponseEntity<ApiResponse<AuthDto.TwoFactorSetupResponse>> setupTwoFactor(@AuthenticationPrincipal UserPrincipal principal) {
        TotpService.Setup setup = totpService.beginSetup(me(principal));
        return ResponseEntity.ok(ApiResponse.success(new AuthDto.TwoFactorSetupResponse(setup.secret(), setup.otpauthUri())));
    }

    @PostMapping("/2fa/enable")
    @Operation(summary = "Bật 2FA bằng mã đầu tiên từ ứng dụng; trả về mã dự phòng (chỉ hiện một lần)")
    public ResponseEntity<ApiResponse<Map<String, List<String>>>> enableTwoFactor(@AuthenticationPrincipal UserPrincipal principal,
                                                                                  @Valid @RequestBody AuthDto.CodeRequest req) {
        User user = me(principal);
        List<String> recovery = totpService.enable(user, req.getCode());
        userService.evictProfile(user.getId());
        auditService.logAction(user.getId(), "MFA_ENABLED", "AUTH", null, null, ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Đã bật xác thực 2 lớp.", Map.of("recoveryCodes", recovery)));
    }

    @PostMapping("/2fa/disable")
    @Operation(summary = "Tắt 2FA: cần mật khẩu và một mã xác thực")
    public ResponseEntity<ApiResponse<String>> disableTwoFactor(@AuthenticationPrincipal UserPrincipal principal,
                                                                @Valid @RequestBody AuthDto.PasswordAndCodeRequest req) {
        User user = me(principal);
        totpService.disable(user, req.getPassword(), req.getCode());
        userService.evictProfile(user.getId());
        auditService.logAction(user.getId(), "MFA_DISABLED", "AUTH", null, null, ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Đã tắt xác thực 2 lớp."));
    }

    // ---------- Xác minh email ----------

    @PostMapping("/email/send-code")
    @Operation(summary = "Gửi mã xác minh tới email của tài khoản")
    public ResponseEntity<ApiResponse<String>> sendEmailCode(@AuthenticationPrincipal UserPrincipal principal) {
        accountService.sendEmailVerificationCode(me(principal));
        return ResponseEntity.ok(ApiResponse.success("Đã gửi mã xác minh tới email của bạn (hiệu lực 15 phút)."));
    }

    @PostMapping("/email/verify")
    @Operation(summary = "Xác minh email bằng mã 6 số")
    public ResponseEntity<ApiResponse<AuthDto.UserDto>> verifyEmail(@AuthenticationPrincipal UserPrincipal principal,
                                                                    @Valid @RequestBody AuthDto.CodeRequest req) {
        User user = me(principal);
        accountService.verifyEmail(user, req.getCode());
        userService.evictProfile(user.getId());
        auditService.logAction(user.getId(), "EMAIL_VERIFIED", "AUTH", null, null, ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Email đã được xác minh.", userService.toDto(user)));
    }

    // ---------- Đồng ý của phụ huynh (không cần đăng nhập: phụ huynh mở link từ email) ----------

    @GetMapping("/consent/{token}")
    @Operation(summary = "Thông tin tài khoản của con để phụ huynh xem trước khi quyết định")
    public ResponseEntity<ApiResponse<Map<String, String>>> describeConsent(@PathVariable String token) {
        return ResponseEntity.ok(ApiResponse.success(accountService.describeConsentRequest(token)));
    }

    @PostMapping("/consent")
    @Operation(summary = "Phụ huynh đồng ý hoặc từ chối việc xử lý dữ liệu của con")
    public ResponseEntity<ApiResponse<String>> decideConsent(@Valid @RequestBody AuthDto.ConsentDecisionRequest req) {
        User child = accountService.decideConsent(req.getToken(), req.isApprove());
        userService.evictProfile(child.getId());
        if (!req.isApprove()) sessionService.revokeAll(child.getId(), null);
        auditService.logAction(child.getId(), req.isApprove() ? "PARENT_CONSENT_GRANTED" : "PARENT_CONSENT_DENIED",
                "AUTH", null, null, ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success(req.isApprove()
                ? "Cảm ơn Quý phụ huynh đã xác nhận. Con có thể tiếp tục học trên DMKLab."
                : "Đã ghi nhận. Tài khoản của con đã bị khoá và đăng xuất khỏi mọi thiết bị."));
    }

    // ---------- Dữ liệu cá nhân ----------

    @GetMapping("/account/export")
    @Operation(summary = "Tải toàn bộ dữ liệu cá nhân của tài khoản (JSON)")
    public ResponseEntity<Map<String, Object>> exportAccount(@AuthenticationPrincipal UserPrincipal principal) {
        User user = me(principal);
        auditService.logAction(user.getId(), "DATA_EXPORTED", "AUTH", null, null, ClientIp.current());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"dmklab-du-lieu-" + user.getUsername() + ".json\"")
                .contentType(MediaType.APPLICATION_JSON)
                .body(accountService.exportData(user));
    }

    @DeleteMapping("/account")
    @Operation(summary = "Xoá tài khoản: ẩn danh hoá hồ sơ, xoá trò chuyện AI, đăng xuất mọi thiết bị")
    public ResponseEntity<ApiResponse<String>> deleteAccount(@AuthenticationPrincipal UserPrincipal principal,
                                                             @Valid @RequestBody AuthDto.PasswordAndCodeRequest req,
                                                             HttpServletResponse httpResponse) {
        User user = me(principal);
        if (user.isTotpEnabled()) totpService.requireCode(user, req.getCode());
        accountService.deleteAccount(user, req.getPassword());
        userService.evictProfile(user.getId());
        sessionService.revokeAll(user.getId(), null);
        refreshTokenCookie.clear(httpResponse);
        auditService.logAction(user.getId(), "ACCOUNT_DELETED", "AUTH", null, null, ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Tài khoản của bạn đã được xoá."));
    }
}
