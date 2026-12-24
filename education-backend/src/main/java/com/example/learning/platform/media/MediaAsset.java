package com.example.learning.platform.media;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/** Một tệp đã tải lên kho lưu trữ (video, ảnh, tài liệu). */
@Entity
@Table(name = "media_assets")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MediaAsset {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "storage_key", nullable = false, unique = true, length = 512)
    private String storageKey;

    @Column(nullable = false, length = 60)
    private String provider;

    @Column(nullable = false, length = 20)
    private String category;

    @Column(name = "original_filename", nullable = false)
    private String originalFilename;

    @Column(name = "content_type", nullable = false, length = 100)
    private String contentType;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    @Column(nullable = false, length = 1024)
    private String url;

    @Column(name = "hls_url", length = 1024)
    private String hlsUrl;

    @Column(name = "duration_seconds")
    private Integer durationSeconds;

    @Column(name = "lesson_id")
    private UUID lessonId;

    @Column(name = "uploaded_by")
    private UUID uploadedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }

    /** URL nên dùng để phát: HLS nếu có, nếu không thì tệp gốc. */
    public String playbackUrl() {
        return hlsUrl != null && !hlsUrl.isBlank() ? hlsUrl : url;
    }
}
