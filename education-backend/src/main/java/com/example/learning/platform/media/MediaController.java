package com.example.learning.platform.media;

import com.example.learning.audit.service.AuditService;
import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/media")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
@Tag(name = "Admin Media", description = "Danh sách tệp đã tải lên và gắn video vào bài học")
public class MediaController {

    private final MediaService mediaService;
    private final AuditService auditService;

    @PostMapping("/assets")
    @Operation(summary = "Ghi nhận tệp vừa tải lên kho lưu trữ (tùy chọn gắn luôn vào bài học)",
            security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<MediaDto.AssetItem>> register(
            @Valid @RequestBody MediaDto.RegisterRequest req,
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest http) {
        MediaDto.AssetItem item = mediaService.register(req, principal.getId());
        auditService.logAction(principal.getId(), "REGISTER_MEDIA_ASSET", "MEDIA_ASSET", item.storageKey(),
                "Ghi nhận tệp " + item.originalFilename()
                        + (item.lessonId() != null ? " và gắn vào bài học " + item.lessonId() : ""),
                com.example.learning.platform.security.ClientIp.resolve(http));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("Đã ghi nhận tệp", item));
    }

    @GetMapping("/assets")
    @Operation(summary = "Danh sách 200 tệp tải lên gần nhất", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<List<MediaDto.AssetItem>>> list() {
        return ResponseEntity.ok(ApiResponse.success(mediaService.listRecent()));
    }

    @PutMapping("/assets/{assetId}/lesson")
    @Operation(summary = "Gắn video vào bài học (cập nhật URL phát của bài)", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<MediaDto.AssetItem>> assign(
            @PathVariable UUID assetId,
            @Valid @RequestBody MediaDto.AssignLessonRequest req,
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest http) {
        MediaDto.AssetItem item = mediaService.assignToLesson(assetId, req);
        auditService.logAction(principal.getId(), "ASSIGN_LESSON_VIDEO", "LESSON", String.valueOf(req.lessonId()),
                "Gắn video " + item.originalFilename() + " vào bài học", com.example.learning.platform.security.ClientIp.resolve(http));
        return ResponseEntity.ok(ApiResponse.success("Đã gắn video vào bài học", item));
    }

    @DeleteMapping("/assets/{assetId}")
    @Operation(summary = "Xoá tệp khỏi kho lưu trữ và danh sách (bài đang dùng video này sẽ không còn video)",
            security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable UUID assetId,
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest http) {
        MediaDto.AssetItem item = mediaService.delete(assetId);
        auditService.logAction(principal.getId(), "DELETE_MEDIA_ASSET", "MEDIA_ASSET", item.storageKey(),
                "Xoá tệp " + item.originalFilename()
                        + (item.lessonTitle() != null ? " (video của bài " + item.lessonTitle() + ")" : ""),
                com.example.learning.platform.security.ClientIp.resolve(http));
        return ResponseEntity.ok(ApiResponse.success("Đã xoá tệp", null));
    }

    @GetMapping("/lessons")
    @Operation(summary = "Danh sách bài học (kể cả chưa xuất bản) để chọn khi gắn video",
            security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<List<MediaDto.LessonOption>>> lessons() {
        return ResponseEntity.ok(ApiResponse.success(mediaService.lessonOptions()));
    }
}
