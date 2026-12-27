package com.example.learning.progress.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "learning_progress", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"user_id", "lesson_id"})
})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
// Chỉ ghi cột thay đổi: lưu vị trí xem không được ghi đè is_completed do request khác vừa đặt (chống cộng điểm 2 lần).
@org.hibernate.annotations.DynamicUpdate
public class LearningProgress {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "lesson_id", nullable = false)
    private UUID lessonId;

    @Column(name = "position_seconds", nullable = false)
    @Builder.Default
    private int positionSeconds = 0;

    @Column(name = "is_completed", nullable = false)
    @Builder.Default
    private boolean isCompleted = false;

    @Column(name = "mastery_level", nullable = false, length = 20)
    @Builder.Default
    private String masteryLevel = "FAMILIAR"; // NOT_STARTED, FAMILIAR, PROFICIENT, MASTERED

    @Column(name = "last_accessed_at")
    private Instant lastAccessedAt;

    /** Thời điểm hoàn thành bài lần đầu (V14), dùng cho thống kê "bài hoàn thành tuần này". */
    @Column(name = "completed_at")
    private Instant completedAt;

    /** Thời điểm đạt quiz lần đầu (V19). Điểm quiz chỉ cộng khi còn null. */
    @Column(name = "quiz_passed_at")
    private Instant quizPassedAt;

    /** Thời điểm mở bài lần đầu do server ghi (V21); dùng để đo thời gian xem thật. */
    @Column(name = "started_at")
    private Instant startedAt;

    @PrePersist
    @PreUpdate
    protected void onAccess() {
        this.lastAccessedAt = Instant.now();
    }
}
