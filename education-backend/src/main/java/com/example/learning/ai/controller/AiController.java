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
