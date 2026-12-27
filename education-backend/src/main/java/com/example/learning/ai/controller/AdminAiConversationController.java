package com.example.learning.ai.controller;

import com.example.learning.ai.dto.AiChatDto;
import com.example.learning.ai.entity.ChatMessage;
import com.example.learning.ai.entity.ChatSession;
import com.example.learning.ai.repository.ChatMessageRepository;
import com.example.learning.ai.repository.ChatSessionRepository;
import com.example.learning.audit.service.AuditService;
import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.security.ClientIp;
import com.example.learning.platform.security.UserPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.springframework.http.HttpStatus.NOT_FOUND;

/**
 * Trang quản trị: xem từng tài khoản đã hỏi gia sư AI những gì và trả lời trực tiếp (tin nhắn vai trò TEACHER).
 * Câu hỏi của khách chưa đăng nhập không được lưu nên không có ở đây. Mỗi lần mở hội thoại và mỗi câu trả lời đều ghi nhật ký kiểm toán.
 */
@RestController
@RequestMapping("/api/v1/admin/ai/conversations")
@PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
@RequiredArgsConstructor
public class AdminAiConversationController {

    public static final String TEACHER = "TEACHER";
    private static final int PAGE_SIZE = 50;

    private final NamedParameterJdbcTemplate jdbc;
    private final ChatSessionRepository sessions;
    private final ChatMessageRepository messages;
    private final AuditService auditService;

    public record ConversationItem(UUID sessionId, UUID userId, String username, String fullName, String title,
                                   long questionCount, String lastQuestion, Instant lastMessageAt,
                                   boolean answeredByTeacher) {
    }

    public record ReplyInput(@NotBlank(message = "Nội dung trả lời không được để trống")
                             @Size(max = AiChatDto.ChatRequest.MAX_MESSAGE_LENGTH, message = "Trả lời tối đa 2000 ký tự")
                             String content) {
    }

    /** Hội thoại gần đây nhất trước; q lọc theo tên đăng nhập, họ tên hoặc nội dung câu hỏi. */
    @GetMapping
    public ResponseEntity<ApiResponse<List<ConversationItem>>> list(@RequestParam(name = "q", required = false) String q,
                                                                    @RequestParam(name = "page", defaultValue = "0") int page) {
        String term = q == null ? "" : q.trim();
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("term", term)
                .addValue("like", "%" + term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%")
                .addValue("limit", PAGE_SIZE)
                .addValue("offset", Math.max(0, page) * PAGE_SIZE);
        List<ConversationItem> items = jdbc.query("""
                SELECT s.id, s.user_id, u.username, u.full_name, s.title, last.created_at AS last_at,
                       (SELECT COUNT(*) FROM chat_messages m WHERE m.session_id = s.id AND m.sender_role = 'USER') AS questions,
                       (SELECT m.content FROM chat_messages m WHERE m.session_id = s.id AND m.sender_role = 'USER'
                         ORDER BY m.created_at DESC LIMIT 1) AS last_question,
                       EXISTS (SELECT 1 FROM chat_messages m WHERE m.session_id = s.id AND m.sender_role = 'TEACHER') AS answered
                FROM chat_sessions s
                JOIN users u ON u.id = s.user_id
                JOIN LATERAL (SELECT m.created_at FROM chat_messages m WHERE m.session_id = s.id
                              ORDER BY m.created_at DESC LIMIT 1) last ON TRUE
                WHERE s.session_type = 'LEARNING'
                  AND (:term = '' OR u.username ILIKE :like OR u.full_name ILIKE :like
                       OR EXISTS (SELECT 1 FROM chat_messages m WHERE m.session_id = s.id AND m.sender_role = 'USER'
                                  AND m.content ILIKE :like))
                ORDER BY last.created_at DESC
                LIMIT :limit OFFSET :offset
                """, params, (rs, i) -> new ConversationItem(
                rs.getObject("id", UUID.class), rs.getObject("user_id", UUID.class),
                rs.getString("username"), rs.getString("full_name"), rs.getString("title"),
                rs.getLong("questions"), preview(rs.getString("last_question")),
                rs.getTimestamp("last_at").toInstant(), rs.getBoolean("answered")));
        return ResponseEntity.ok(ApiResponse.success(items));
    }

    @GetMapping("/{sessionId}/messages")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<List<AiChatDto.MessageItem>>> messages(@PathVariable UUID sessionId,
                                                                            @AuthenticationPrincipal UserPrincipal principal) {
        ChatSession session = learningSession(sessionId);
        audit(principal, "AI_CHAT_VIEW", sessionId, "Xem hội thoại gia sư AI của người dùng " + session.getUserId());
        return ResponseEntity.ok(ApiResponse.success(messages.findBySessionIdOrderByCreatedAtAsc(sessionId).stream()
                .map(AdminAiConversationController::toItem).toList()));
    }

    @PostMapping("/{sessionId}/reply")
    @Transactional
    public ResponseEntity<ApiResponse<AiChatDto.MessageItem>> reply(@PathVariable UUID sessionId,
                                                                   @Valid @RequestBody ReplyInput input,
                                                                   @AuthenticationPrincipal UserPrincipal principal) {
        ChatSession session = learningSession(sessionId);
        ChatMessage saved = messages.save(ChatMessage.builder()
                .sessionId(session.getId()).senderRole(TEACHER).content(input.content().trim()).tokensUsed(0).build());
        audit(principal, "AI_CHAT_TEACHER_REPLY", sessionId, "Trả lời câu hỏi gia sư AI của người dùng " + session.getUserId());
        return ResponseEntity.ok(ApiResponse.success(toItem(saved)));
    }

    private ChatSession learningSession(UUID sessionId) {
        return sessions.findById(sessionId)
                .filter(s -> "LEARNING".equals(s.getSessionType()))
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy hội thoại"));
    }

    private void audit(UserPrincipal principal, String action, UUID sessionId, String details) {
        if (principal != null) {
            auditService.logAction(principal.getId(), action, "AI_CHAT", sessionId.toString(), details, ClientIp.current());
        }
    }

    static AiChatDto.MessageItem toItem(ChatMessage m) {
        return AiChatDto.MessageItem.builder()
                .id(m.getId()).senderRole(m.getSenderRole()).content(m.getContent()).createdAt(m.getCreatedAt()).build();
    }

    private static String preview(String s) {
        if (s == null) return null;
        return s.length() <= 160 ? s : s.substring(0, 160) + "…";
    }
}
