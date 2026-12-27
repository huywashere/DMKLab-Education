package com.example.learning.identity.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "users")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true, length = 50)
    private String username;

    @Column(nullable = false, unique = true, length = 100)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(name = "full_name", nullable = false, length = 100)
    private String fullName;

    @Column(nullable = false, length = 30)
    @Enumerated(EnumType.STRING)
    private UserRole role;

    @Column(name = "avatar_url")
    private String avatarUrl;

    @Builder.Default
    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(columnDefinition = "TEXT")
    private String bio;

    @Builder.Default
    @Column(name = "energy_points", nullable = false)
    private int energyPoints = 1000;

    @Builder.Default
    @Column(name = "streak_days", nullable = false)
    private int streakDays = 1;

    /** Bí mật TOTP đã mã hoá (TotpService); null khi chưa thiết lập. */
    @Column(name = "totp_secret")
    private String totpSecret;

    @Builder.Default
    @Column(name = "totp_enabled", nullable = false)
    private boolean totpEnabled = false;

    /** Bước thời gian (30 giây) của mã TOTP dùng gần nhất: chặn dùng lại một mã. */
    @Column(name = "totp_last_step")
    private Long totpLastStep;

    /** Mã dự phòng còn lại, dạng bcrypt, ngăn cách bằng dấu phẩy. */
    @Column(name = "totp_recovery_codes", columnDefinition = "TEXT")
    private String totpRecoveryCodes;

    @Builder.Default
    @Column(name = "email_verified", nullable = false)
    private boolean emailVerified = false;

    @Column(name = "birth_year")
    private Integer birthYear;

    @Column(name = "parent_email", length = 100)
    private String parentEmail;

    /** NOT_REQUIRED | PENDING | GRANTED | DENIED (xem V18). */
    @Builder.Default
    @Column(name = "consent_status", nullable = false, length = 20)
    private String consentStatus = "NOT_REQUIRED";

    @Column(name = "consent_updated_at")
    private Instant consentUpdatedAt;

    @Column(name = "created_at", updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = Instant.now();
        updatedAt = Instant.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = Instant.now();
    }
}
