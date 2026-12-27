package com.example.learning.platform.contact;

import com.example.learning.audit.service.AuditService;
import com.example.learning.platform.api.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Public Inquiries & Contact", description = "Biểu mẫu liên hệ & Phản hồi cộng đồng có cơ chế chống spam")
public class ContactController {

    private final AuditService auditService;
    private final ContactMessageRepository contactMessages;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ContactRequest {
        @NotBlank(message = "Họ tên không được để trống")
        @Size(max = 100, message = "Họ tên tối đa 100 ký tự")
        private String fullName;

        @NotBlank(message = "Email không được để trống")
        @Email(message = "Email không đúng định dạng")
        @Size(max = 100, message = "Email tối đa 100 ký tự")
        private String email;

        @Size(max = 20)
        private String phone;
        @Size(max = 30)
        private String role;
        @Size(max = 30)
        private String grade;
        @Size(max = 150, message = "Chủ đề tối đa 150 ký tự")
        private String subject;

        @NotBlank(message = "Nội dung tin nhắn không được để trống")
        @Size(max = 5000, message = "Nội dung tối đa 5000 ký tự")
        private String message;

        // Anti-bot honeypot field (Phải để trống đối với người dùng thật)
        private String honeypot;
    }

    @PostMapping("/contact")
    @Operation(summary = "Gửi tin nhắn liên hệ / yêu cầu tư vấn học tập (Chống spam tự động)")
    public ResponseEntity<ApiResponse<String>> submitContact(
            @Valid @RequestBody ContactRequest request,
            HttpServletRequest servletRequest) {

        String clientIp = com.example.learning.platform.security.ClientIp.resolve(servletRequest);

        // 1. Kiểm tra Honeypot Bot Trap: nếu trường này có dữ liệu -> Chặn spam bot
        if (StringUtils.hasText(request.getHoneypot())) {
            log.warn("[SPAM_BOT_BLOCKED] Bot tự động điền trường honeypot từ IP: {}", clientIp);
            auditService.logAction(null, "SPAM_BOT_TRAPPED", "CONTACT", request.getEmail(), "Bẫy Honeypot kích hoạt thành công", clientIp);
            // Trả về thành công giả để đánh lừa bot không thử cách khác
            return ResponseEntity.ok(ApiResponse.success("Tin nhắn của bạn đã được tiếp nhận. Đội ngũ DMKLab sẽ phản hồi sớm nhất."));
        }

        // 2. Kiểm tra XSS / SQLi Payload và tiến hành khử độc (Input Sanitization)
        if (com.example.learning.platform.security.InputSanitizer.containsMaliciousPayload(request.getMessage()) ||
            com.example.learning.platform.security.InputSanitizer.containsMaliciousPayload(request.getFullName())) {
            log.warn("[XSS_PAYLOAD_DETECTED] Phát hiện mã độc trong form liên hệ từ IP {}: {}", clientIp, request.getEmail());
            auditService.logAction(null, "XSS_INJECTION_BLOCKED", "SECURITY", request.getEmail(), "Phát hiện và khử độc mã độc XSS trong tin nhắn liên hệ", clientIp);
        }

        String safeFullName = com.example.learning.platform.security.InputSanitizer.sanitize(request.getFullName());
        String safeMessage = com.example.learning.platform.security.InputSanitizer.sanitize(request.getMessage());

        // 3. Lưu tin nhắn để admin đọc và trả lời (giao diện hiển thị dạng chữ thuần nên lưu nguyên văn).
        contactMessages.save(ContactMessage.builder()
                .fullName(request.getFullName().trim())
                .email(request.getEmail().trim())
                .phone(blankToNull(request.getPhone()))
                .senderRole(blankToNull(request.getRole()))
                .grade(blankToNull(request.getGrade()))
                .subject(blankToNull(request.getSubject()))
                .message(request.getMessage().trim())
                .clientIp(clientIp)
                .build());

        // 4. Ghi nhận nhật ký liên hệ hợp lệ
        auditService.logAction(
                null,
                "CONTACT_INQUIRY_SUBMITTED",
                "CONTACT",
                request.getEmail(),
                String.format("Học viên/Phụ huynh [%s] gửi yêu cầu: %s (Nội dung đã khử độc an toàn: %s)", safeFullName, request.getSubject(), safeMessage),
                clientIp
        );

        log.info("[CONTACT_SUBMITTED] Từ {}: {} - {}", request.getEmail(), request.getFullName(), request.getSubject());
        return ResponseEntity.ok(ApiResponse.success("Tin nhắn của bạn đã được gửi thành công! Chuyên viên giáo dục DMKLab sẽ liên hệ lại qua email trong 24 giờ làm việc."));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
