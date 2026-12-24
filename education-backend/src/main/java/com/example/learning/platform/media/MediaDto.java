package com.example.learning.platform.media;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public final class MediaDto {

    private MediaDto() {
    }

    /** Trình duyệt báo backend sau khi đã tải tệp lên kho lưu trữ thành công. */
    public record RegisterRequest(
            @NotBlank @Size(max = 512) String storageKey,
            @NotBlank @Size(max = 255) String filename,
            @Size(max = 100) String contentType,
            @NotNull @Positive Long sizeBytes,
            UUID lessonId,
            @Min(0) @Max(86_400) Integer durationSeconds) {
    }

    public record AssignLessonRequest(
            @NotNull UUID lessonId,
            @Min(0) @Max(86_400) Integer durationSeconds) {
    }

    public record AssetItem(
            UUID id,
            String storageKey,
            String provider,
            String category,
            String originalFilename,
            String contentType,
            long sizeBytes,
            String url,
            String hlsUrl,
            Integer durationSeconds,
            UUID lessonId,
            String lessonTitle,
            Instant createdAt) {
    }

    public record LessonOption(
            UUID id,
            String title,
            String subjectName,
            String gradeName,
            boolean published,
            boolean hasVideo) {
    }
}
