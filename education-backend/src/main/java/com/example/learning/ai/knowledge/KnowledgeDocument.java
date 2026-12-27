package com.example.learning.ai.knowledge;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "knowledge_documents")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class KnowledgeDocument {

    public static final String SOURCE_UPLOAD = "UPLOAD";
    public static final String SOURCE_LESSON = "LESSON";
    /** Tệp tự nạp từ kho lưu trữ (Cloudinary). */
    public static final String SOURCE_STORAGE = "STORAGE";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "source_type", nullable = false, length = 20)
    private String sourceType;

    @Column(name = "original_filename")
    private String originalFilename;

    /** Mã tệp trong kho lưu trữ (vd public_id Cloudinary) với tài liệu tự nạp; duy nhất để không nạp trùng. */
    @Column(name = "source_ref", length = 512)
    private String sourceRef;

    @Column(name = "lesson_id")
    private UUID lessonId;

    @Column(name = "subject_id")
    private UUID subjectId;

    @Column(name = "grade_level")
    private Integer gradeLevel;

    @Column(name = "char_count", nullable = false)
    private int charCount;

    @Column(name = "chunk_count", nullable = false)
    private int chunkCount;

    @Column(name = "embedded_chunk_count", nullable = false)
    private int embeddedChunkCount;

    @Column(name = "uploaded_by")
    private UUID uploadedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
