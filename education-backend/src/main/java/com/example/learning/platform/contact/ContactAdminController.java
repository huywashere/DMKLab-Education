package com.example.learning.platform.contact;

import com.example.learning.audit.service.AuditService;
import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.security.ClientIp;
import com.example.learning.platform.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.NOT_FOUND;

/** Hộp thư liên hệ trong trang quản trị: đọc tin nhắn và đánh dấu đã đọc / đã xử lý. */
@RestController
@RequestMapping("/api/v1/admin/contact-messages")
@PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
@RequiredArgsConstructor
public class ContactAdminController {

    private static final int PAGE_SIZE = 200;

    private final ContactMessageRepository contactMessages;
    private final AuditService auditService;

    public record StatusInput(String status) {}

    public record Inbox(long newCount, List<ContactMessage> messages) {}

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<Inbox>> list(@RequestParam(name = "status", required = false) String status) {
        PageRequest page = PageRequest.of(0, PAGE_SIZE);
        List<ContactMessage> messages = status == null || status.isBlank() || "ALL".equalsIgnoreCase(status)
                ? contactMessages.findAllByOrderByCreatedAtDesc(page)
                : contactMessages.findByStatusOrderByCreatedAtDesc(normalize(status), page);
        return ResponseEntity.ok(ApiResponse.success(new Inbox(contactMessages.countByStatus("NEW"), messages)));
    }

    @PatchMapping("/{id}/status")
    @Transactional
    public ResponseEntity<ApiResponse<ContactMessage>> setStatus(@PathVariable UUID id, @RequestBody StatusInput input,
                                                                 @AuthenticationPrincipal UserPrincipal principal) {
        String status = normalize(input.status());
        ContactMessage message = contactMessages.findById(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy tin nhắn"));
        message.setStatus(status);
        message.setHandledBy(principal != null ? principal.getId() : null);
        message.setHandledAt(Instant.now());
        ContactMessage saved = contactMessages.save(message);
        if (principal != null) {
            auditService.logAction(principal.getId(), "CONTACT_MESSAGE_" + status, "CONTACT", id.toString(),
                    "Đánh dấu tin nhắn liên hệ là " + status, ClientIp.current());
        }
        return ResponseEntity.ok(ApiResponse.success(saved));
    }

    private static String normalize(String status) {
        String s = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!ContactMessage.STATUSES.contains(s)) {
            throw new ResponseStatusException(BAD_REQUEST, "Trạng thái phải là NEW, READ hoặc RESOLVED");
        }
        return s;
    }
}
