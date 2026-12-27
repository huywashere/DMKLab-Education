package com.example.learning.ai.controller;

import com.example.learning.ai.dto.AiChatDto;
import com.example.learning.ai.service.AiService;
import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.security.ClientIp;
import com.example.learning.platform.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/ai")
@RequiredArgsConstructor
@Tag(name = "AI Chatbots", description = "Chatbot học tập Socratic DMK AI & Trợ lý Quản trị")
public class AiController {

    private final AiService aiService;
    /** Mỗi câu trả lời dạng stream chạy trên một luồng ảo riêng cho tới khi model viết xong. */
    private final java.util.concurrent.ExecutorService streamExecutor = java.util.concurrent.Executors.newVirtualThreadPerTaskExecutor();

    @PostMapping("/learning/chat")
    @Operation(summary = "Chatbot học tập Socratic dành cho học sinh (Có kiểm soát quota & ngữ cảnh)", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<AiChatDto.ChatResponse>> learningChat(
            @Valid @RequestBody AiChatDto.ChatRequest req,
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest request) {
        // Khách chưa đăng nhập vẫn hỏi được, giới hạn theo IP và không lưu lịch sử (xem AiService.processGuestChat).
        // Có gửi token mà token hỏng/hết hạn: báo 401 để trình duyệt đăng nhập lại, không lặng lẽ tính vào hạn mức khách.
        if (principal == null && request.getHeader("Authorization") != null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Phiên đăng nhập đã hết hạn, em đăng nhập lại nhé.");
        }
        return ResponseEntity.ok(ApiResponse.success(principal != null
                ? aiService.processLearningChat(principal.getId(), req)
                : aiService.processGuestChat(ClientIp.resolve(request), req)));
    }

    /**
     * Như /learning/chat nhưng trả lời dạng SSE: "delta" = chữ mới của câu trả lời, "reset" = model hỏng giữa chừng,
     * xoá chữ đã hiện (model sau viết lại), "done" = ChatResponse đầy đủ như /learning/chat, "error" = {status, message}.
     */
    @PostMapping(value = "/learning/chat/stream", produces = org.springframework.http.MediaType.TEXT_EVENT_STREAM_VALUE)
    @Operation(summary = "Gia sư học tập, câu trả lời hiện dần (SSE)", security = @SecurityRequirement(name = "bearerAuth"))
    public org.springframework.web.servlet.mvc.method.annotation.SseEmitter learningChatStream(
            @Valid @RequestBody AiChatDto.ChatRequest req,
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest request,
            jakarta.servlet.http.HttpServletResponse response) {
        if (principal == null && request.getHeader("Authorization") != null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Phiên đăng nhập đã hết hạn, em đăng nhập lại nhé.");
        }
        UUID userId = principal != null ? principal.getId() : null;
        String clientKey = ClientIp.resolve(request);
        // Nginx không gom phản hồi lại, chữ tới trình duyệt ngay.
        response.setHeader("X-Accel-Buffering", "no");
        var emitter = new org.springframework.web.servlet.mvc.method.annotation.SseEmitter(180_000L);
        streamExecutor.execute(() -> {
            AiService.ReplyListener listener = new AiService.ReplyListener() {
                public void delta(String text) { send(emitter, "delta", java.util.Map.of("text", text)); }
                public void reset() { send(emitter, "reset", java.util.Map.of()); }
            };
            try {
                AiChatDto.ChatResponse res = userId != null
                        ? aiService.processLearningChat(userId, req, listener)
                        : aiService.processGuestChat(clientKey, req, listener);
                send(emitter, "done", res);
            } catch (com.example.learning.ai.exception.AiQuotaExceededException e) {
                send(emitter, "error", java.util.Map.of("status", 429, "message", e.getMessage()));
            } catch (RuntimeException e) {
                org.slf4j.LoggerFactory.getLogger(AiController.class).warn("[AI] Trả lời dạng stream lỗi: {}", e.toString());
                send(emitter, "error", java.util.Map.of("status", 500, "message", "Gia sư chưa trả lời được, em thử lại sau ít phút nhé."));
            }
            emitter.complete();
        });
        return emitter;
    }

    /** Học sinh đóng khung chat giữa chừng: bỏ qua, câu trả lời vẫn được lưu như bình thường. */
    private static void send(org.springframework.web.servlet.mvc.method.annotation.SseEmitter emitter, String event, Object data) {
        try {
            emitter.send(org.springframework.web.servlet.mvc.method.annotation.SseEmitter.event().name(event).data(data));
        } catch (Exception ignored) {
            // kết nối đã đóng
        }
    }

    @GetMapping("/learning/latest")
    @Operation(summary = "Phiên học gần nhất của chính học sinh (gồm câu trả lời của thầy/cô)", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<AiChatDto.LatestSession>> latestSession(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(aiService.latestLearningSession(principal.getId())));
    }

    @PostMapping("/learning/new-session")
    @Operation(summary = "Xoá cuộc trò chuyện trong khung chat: bắt đầu phiên học mới rỗng", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<UUID>> newLearningSession(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(aiService.startNewLearningSession(principal.getId())));
    }

    @GetMapping("/models")
    @Operation(summary = "Các model AI đang bật (để chọn trong khung chat)", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<List<AiChatDto.ModelOption>>> models() {
        return ResponseEntity.ok(ApiResponse.success(aiService.availableModels()));
    }

    @PostMapping("/admin/chat")
    @Operation(summary = "Chatbot hướng dẫn nghiệp vụ dành cho Quản trị viên & Giáo viên", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<AiChatDto.ChatResponse>> adminChat(
            @Valid @RequestBody AiChatDto.ChatRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                aiService.processAdminChat(principal.getId(), req)));
    }

    @GetMapping("/sessions/{sessionId}/history")
    @Operation(summary = "Lấy lịch sử tin nhắn của một phiên hội thoại AI", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<List<AiChatDto.MessageItem>>> getHistory(
            @PathVariable UUID sessionId,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(
                aiService.getSessionHistory(sessionId, principal.getId())));
    }
}
