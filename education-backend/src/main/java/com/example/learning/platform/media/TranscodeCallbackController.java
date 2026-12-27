package com.example.learning.platform.media;

import com.example.learning.audit.service.AuditService;
import com.example.learning.content.repository.LessonRepository;
import com.example.learning.platform.admin.AdminDto;
import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.config.CacheConfig;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Caching;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Worker Go gọi về đây khi nén HLS xong. Nằm dưới /internal nên InternalApiKeyFilter bắt buộc khoá nội bộ;
 * trước đây nằm trong AdminController (chỉ admin) nên worker luôn bị từ chối.
 */
@RestController
@RequiredArgsConstructor
@Tag(name = "Internal", description = "API nội bộ cho các dịch vụ Go")
public class TranscodeCallbackController {

    public static final String PATH = "/api/v1/internal/media/transcode-callback";
    private static final UUID SYSTEM_ACTOR = UUID.fromString("11111111-1111-1111-1111-111111111111");

    private final LessonRepository lessonRepository;
    private final AuditService auditService;

    @PostMapping(PATH)
    @Operation(summary = "Webhook nhận kết quả xử lý HLS từ Golang Video Transcoder Worker")
    @Caching(evict = {
            @CacheEvict(value = CacheConfig.CACHE_LESSON_DETAIL, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_LESSONS_BY_SUBJECT, allEntries = true)
    })
    public ResponseEntity<ApiResponse<String>> handleTranscodeCallback(@RequestBody AdminDto.TranscodeCallbackRequest req) {
        if ("COMPLETED".equalsIgnoreCase(req.getStatus()) && req.getLessonId() != null && !req.getLessonId().isBlank()) {
            try {
                lessonRepository.findById(UUID.fromString(req.getLessonId())).ifPresent(lesson -> {
                    lesson.setVideoUrl(req.getHlsMasterUrl());
                    lessonRepository.save(lesson);
                });
            } catch (IllegalArgumentException ignored) {
                // lessonId không phải UUID: vẫn ghi nhật ký bên dưới.
            }
        }

        auditService.logAction(
                SYSTEM_ACTOR,
                "TRANSCODE_CALLBACK_" + req.getStatus(),
                "VIDEO_HLS",
                req.getJobId(),
                "Golang Transcoder hoàn tất job " + req.getJobId() + " (" + req.getUploadedFiles() + " files HLS). Stream: " + req.getHlsMasterUrl(),
                com.example.learning.platform.security.ClientIp.current()
        );

        return ResponseEntity.ok(ApiResponse.success("Đã ghi nhận kết quả chuyển đổi HLS từ Golang Worker."));
    }
}
