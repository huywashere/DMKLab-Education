package com.example.learning.progress.controller;

import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.security.UserPrincipal;
import com.example.learning.progress.dto.ProgressDto;
import com.example.learning.progress.service.ProgressService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@lombok.extern.slf4j.Slf4j
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Learning Progress", description = "Tiến độ học tập và lưu vị trí video")
public class ProgressController {

    private final ProgressService progressService;
    private final com.example.learning.progress.service.DashboardService dashboardService;
    private final com.example.learning.progress.service.StudyDataService studyDataService;

    @GetMapping("/progress/study-data")
    @Operation(summary = "Bài đã lưu, ghi chú và câu cần ôn của chính học sinh (dùng chung trên mọi máy)", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<com.fasterxml.jackson.databind.JsonNode>> getStudyData(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(studyDataService.get(principal.getId())));
    }

    @PutMapping("/progress/study-data")
    @Operation(summary = "Lưu bài đã lưu, ghi chú và câu cần ôn (ghi đè cả khối, tối đa 256 KB)", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<Void>> saveStudyData(@RequestBody com.fasterxml.jackson.databind.JsonNode data,
                                                           @AuthenticationPrincipal UserPrincipal principal) {
        studyDataService.save(principal.getId(), data);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @GetMapping("/progress/dashboard")
    @Operation(summary = "Số liệu bảng học tập: bài học dở, tiến độ theo môn của một lớp, mục tiêu tuần",
            security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<com.example.learning.progress.service.DashboardService.Dashboard>> getDashboard(
            @RequestParam(name = "gradeCode", required = false) String gradeCode,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(ApiResponse.error("Vui lòng đăng nhập"));
        }
        return ResponseEntity.ok(ApiResponse.success(dashboardService.build(principal.getId(), gradeCode)));
    }

    @PutMapping("/lessons/{lessonId}/progress")
    @Operation(summary = "Cập nhật vị trí xem video và tiến độ bài học", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<ProgressDto.ProgressResponse>> updateProgress(
            @PathVariable UUID lessonId,
            @RequestBody ProgressDto.UpdateProgressRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {

        if (principal == null) {
            return ResponseEntity.status(401).body(ApiResponse.error("Vui lòng đăng nhập để lưu tiến độ"));
        }

        return ResponseEntity.ok(ApiResponse.success(
                progressService.updateProgress(principal.getId(), lessonId, req)));
    }

    @GetMapping("/lessons/{lessonId}/progress")
    @Operation(summary = "Lấy tiến độ xem của bài học hiện tại", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<ProgressDto.ProgressResponse>> getLessonProgress(
            @PathVariable UUID lessonId,
            @AuthenticationPrincipal UserPrincipal principal) {

        if (principal == null) {
            return ResponseEntity.ok(ApiResponse.success(null));
        }

        return ResponseEntity.ok(ApiResponse.success(
                progressService.getProgress(principal.getId(), lessonId).orElse(null)));
    }

    @GetMapping("/progress/summary")
    @Operation(summary = "Tổng quan kết quả học tập của học viên", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<ProgressDto.ProgressSummaryResponse>> getSummary(
            @AuthenticationPrincipal UserPrincipal principal) {

        if (principal == null) {
            return ResponseEntity.status(401).body(ApiResponse.error("Vui lòng đăng nhập"));
        }

        return ResponseEntity.ok(ApiResponse.success(
                progressService.getSummary(principal.getId())));
    }

    @PostMapping("/internal/progress/batch-sync")
    @Operation(summary = "Batch Sync nhận nhịp tim học tập gộp từ Golang Live Gateway (Write-Behind Cache)")
    public ResponseEntity<ApiResponse<java.util.Map<String, Object>>> batchSyncProgress(
            @RequestBody java.util.Map<String, Object> req) {

        @SuppressWarnings("unchecked")
        java.util.List<java.util.Map<String, Object>> records = req.get("records") instanceof java.util.List<?> l
                ? (java.util.List<java.util.Map<String, Object>>) l : java.util.List.of();
        // Mỗi bản ghi một transaction riêng: một bài sai (đã gỡ, id lạ) không làm hỏng cả lô của học sinh khác.
        // isCompleted gateway gửi lên bị bỏ qua: server tự quyết định hoàn thành như đường REST.
        int updated = 0;
        for (java.util.Map<String, Object> r : records) {
            try {
                UUID userId = UUID.fromString(String.valueOf(r.get("userId")));
                UUID lessonId = UUID.fromString(String.valueOf(r.get("lessonId")));
                int pos = r.get("positionSeconds") instanceof Number n ? n.intValue() : 0;
                progressService.recordHeartbeat(userId, lessonId, pos);
                updated++;
            } catch (RuntimeException e) {
                log.debug("[BATCH_SYNC] Bỏ qua bản ghi tiến độ: {}", e.getMessage());
            }
        }

        java.util.Map<String, Object> result = java.util.Map.of(
                "updatedCount", updated,
                "message", "Đã đồng bộ thành công " + updated + " bản ghi nhịp tim vào PostgreSQL."
        );
        return ResponseEntity.ok(ApiResponse.success(result));
    }
}
