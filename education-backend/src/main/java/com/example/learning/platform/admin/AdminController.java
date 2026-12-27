package com.example.learning.platform.admin;

import com.example.learning.audit.entity.AuditLog;
import com.example.learning.audit.service.AuditService;
import com.example.learning.identity.entity.User;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.identity.repository.UserRepository;
import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.security.UserPrincipal;
import com.example.learning.progress.repository.LearningProgressRepository;
import com.example.learning.platform.ratelimit.RateLimiterService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

import com.example.learning.platform.security.JwtBlacklistService;
import com.example.learning.platform.storage.StorageDto;
import com.example.learning.platform.storage.StorageService;
import com.example.learning.platform.storage.UploadPolicy;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@Tag(name = "Admin CMS", description = "Quản trị hệ thống, báo cáo tổng quan, RBAC và cấp S3 Presigned URL")
@PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
public class AdminController {

    private final AdminReportService adminReportService;
    private final UserRepository userRepository;
    private final LearningProgressRepository learningProgressRepository;
    private final AuditService auditService;
    private final RateLimiterService rateLimiterService;
    private final JwtBlacklistService jwtBlacklistService;
    private final com.example.learning.identity.service.SessionService sessionService;
    private final StorageService storageService;
    private final UploadPolicy uploadPolicy;
    private final org.springframework.cache.CacheManager cacheManager;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private org.springframework.data.redis.core.StringRedisTemplate redisTemplate;

    private final SecurityHealthService securityHealthService;

    @GetMapping("/security/health")
    @Operation(summary = "Kiểm tra cấu hình bảo mật thật của máy chủ (không trả giá trị bí mật)", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<SecurityHealthService.Report>> getSecurityHealth() {
        return ResponseEntity.ok(ApiResponse.success(securityHealthService.run()));
    }

    @GetMapping("/reports/overview")
    @Operation(summary = "Lấy báo cáo tổng quan KPI hệ thống và hạ tầng (Cache 60s)", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<AdminDto.OverviewReport>> getOverviewReport() {
        return ResponseEntity.ok(ApiResponse.success(adminReportService.getOverviewReport()));
    }

    @GetMapping("/users")
    @Operation(summary = "Lấy danh sách người dùng trong hệ thống kèm vai trò RBAC", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<List<AdminDto.AdminUserItem>>> listUsers(
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String q) {

        UserRole roleFilter = null;
        if (role != null && !role.isBlank()) {
            try {
                roleFilter = UserRole.valueOf(role.trim().toUpperCase());
            } catch (IllegalArgumentException e) {
                return ResponseEntity.ok(ApiResponse.success(List.of()));
            }
        }
        String pattern = "%";
        if (q != null && !q.isBlank()) {
            String escaped = q.trim().toLowerCase()
                    .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
            pattern = "%" + (escaped.length() > 100 ? escaped.substring(0, 100) : escaped) + "%";
        }

        // Lọc và giới hạn trong PostgreSQL, không tải toàn bộ bảng users lên bộ nhớ.
        List<User> users = userRepository.searchForAdmin(roleFilter, pattern,
                org.springframework.data.domain.PageRequest.of(0, 500));

        List<AdminDto.AdminUserItem> result = users.stream()
                .map(u -> AdminDto.AdminUserItem.builder()
                        .id(u.getId())
                        .username(u.getUsername())
                        .email(u.getEmail())
                        .fullName(u.getFullName())
                        .role(u.getRole())
                        .active(u.isActive())
                        .energyPoints(u.getEnergyPoints())
                        .streakDays(u.getStreakDays())
                        .bio(u.getBio())
                        .avatarUrl(u.getAvatarUrl())
                        .createdAt(u.getCreatedAt())
                        .build())
                .collect(Collectors.toList());

        return ResponseEntity.ok(ApiResponse.success(result));
    }

    @PatchMapping("/users/{userId}/status")
    @Operation(summary = "Cập nhật trạng thái kích hoạt/vô hiệu hóa tài khoản", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<AdminDto.AdminUserItem>> toggleUserStatus(
            @PathVariable UUID userId,
            @RequestBody AdminDto.UpdateStatusRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng với ID: " + userId));
        checkCanManage(principal, user, null);

        user.setActive(req.isActive());
        userRepository.save(user);
        evictProfile(userId);
        if (!req.isActive()) {
            // Khoá tài khoản thì đá ra khỏi mọi thiết bị luôn, không chờ token hết hạn.
            jwtBlacklistService.revokeAllSessionsForUser(userId);
            sessionService.revokeAll(userId, null);
        }

        UUID adminId = principal != null ? principal.getId() : UUID.fromString("11111111-1111-1111-1111-111111111111");
        auditService.logAction(
                adminId,
                req.isActive() ? "ENABLE_USER" : "DISABLE_USER",
                "USER",
                userId.toString(),
                "Cập nhật trạng thái người dùng: " + user.getUsername() + " -> " + (req.isActive() ? "Kích hoạt" : "Vô hiệu hóa"),
                com.example.learning.platform.security.ClientIp.current()
        );

        AdminDto.AdminUserItem resItem = AdminDto.AdminUserItem.builder()
                .id(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole())
                .active(user.isActive())
                .energyPoints(user.getEnergyPoints())
                .streakDays(user.getStreakDays())
                .bio(user.getBio())
                .avatarUrl(user.getAvatarUrl())
                .createdAt(user.getCreatedAt())
                .build();

        return ResponseEntity.ok(ApiResponse.success("Đã cập nhật trạng thái người dùng", resItem));
    }

    @PatchMapping("/users/{userId}/role")
    @Operation(summary = "Đổi vai trò người dùng (admin thường chỉ đổi giữa học sinh, giáo viên, phụ huynh)", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<AdminDto.AdminUserItem>> changeUserRole(
            @PathVariable UUID userId,
            @RequestBody AdminDto.UpdateRoleRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {
        UserRole newRole;
        try {
            newRole = UserRole.valueOf(String.valueOf(req.getRole()).trim().toUpperCase(java.util.Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Vai trò không hợp lệ: " + req.getRole());
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng với ID: " + userId));
        checkCanManage(principal, user, newRole);

        UserRole oldRole = user.getRole();
        if (oldRole != newRole) {
            user.setRole(newRole);
            userRepository.save(user);
            evictProfile(userId);
            // Quyền mới áp dụng ngay; đăng xuất để giao diện của người đó tải lại đúng vai trò.
            jwtBlacklistService.revokeAllSessionsForUser(userId);
            sessionService.revokeAll(userId, null);
            auditService.logAction(principal.getId(), "CHANGE_USER_ROLE", "USER", userId.toString(),
                    "Đổi vai trò " + user.getUsername() + ": " + oldRole + " -> " + newRole,
                    com.example.learning.platform.security.ClientIp.current());
        }
        return ResponseEntity.ok(ApiResponse.success("Đã cập nhật vai trò", toItem(user)));
    }

    /**
     * Ai được sửa tài khoản nào: không ai tự khoá hay tự đổi vai trò của mình; admin thường không động vào
     * tài khoản admin/super admin và không cấp quyền admin; chỉ super admin làm được các việc đó.
     */
    static void checkCanManage(UserPrincipal actor, User target, UserRole newRole) {
        if (actor == null) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        }
        if (actor.getId().equals(target.getId())) {
            throw new IllegalArgumentException("Không thể tự khoá hoặc tự đổi vai trò của chính mình");
        }
        if (actor.getRole() == UserRole.SUPER_ADMIN) return;
        boolean targetIsAdmin = target.getRole() == UserRole.ADMIN || target.getRole() == UserRole.SUPER_ADMIN;
        boolean grantsAdmin = newRole == UserRole.ADMIN || newRole == UserRole.SUPER_ADMIN;
        if (targetIsAdmin || grantsAdmin) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN, "Chỉ super admin được quản lý tài khoản quản trị");
        }
    }

    private void evictProfile(UUID userId) {
        org.springframework.cache.Cache cache = cacheManager.getCache(com.example.learning.platform.config.CacheConfig.CACHE_USER_PROFILES);
        if (cache != null) cache.evict(userId.toString());
    }

    private static AdminDto.AdminUserItem toItem(User user) {
        return AdminDto.AdminUserItem.builder()
                .id(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole())
                .active(user.isActive())
                .energyPoints(user.getEnergyPoints())
                .streakDays(user.getStreakDays())
                .bio(user.getBio())
                .avatarUrl(user.getAvatarUrl())
                .createdAt(user.getCreatedAt())
                .build();
    }

    @GetMapping("/roles")
    @Operation(summary = "Lấy danh sách các vai trò RBAC hỗ trợ trong hệ thống")
    public ResponseEntity<ApiResponse<List<String>>> getAvailableRoles() {
        List<String> roles = Arrays.stream(UserRole.values())
                .map(Enum::name)
                .collect(Collectors.toList());
        return ResponseEntity.ok(ApiResponse.success(roles));
    }

    @GetMapping("/audit-logs")
    @Operation(summary = "Lấy danh sách nhật ký kiểm toán mới nhất", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<List<AuditLog>>> getAuditLogs() {
        return ResponseEntity.ok(ApiResponse.success(auditService.getRecentLogs()));
    }

    @PostMapping("/media/upload-url")
    @Operation(summary = "Cấp URL/chữ ký để trình duyệt tải tệp thẳng lên kho lưu trữ (Cloudinary hoặc Cloudflare R2)", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<AdminDto.UploadUrlResponse>> getPresignedUploadUrl(
            @RequestBody AdminDto.UploadUrlRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {

        UploadPolicy.ValidatedUpload upload;
        try {
            upload = uploadPolicy.validate(req.getFilename(), req.getContentType(), req.getFileSizeBytes());
        } catch (UploadPolicy.UnsafeFilenameException e) {
            auditService.logAction(principal.getId(), "MALICIOUS_UPLOAD_BLOCKED", "SECURITY", e.getFilename(), "Phát hiện tệp tin chứa phần mở rộng thực thi hoặc ký tự nguy hiểm bị cấm", com.example.learning.platform.security.ClientIp.current());
            throw e;
        }

        StorageDto.PresignedUploadResponse r2Res = storageService.createPresignedUploadUrl(
                upload.filename(),
                upload.contentType(),
                upload.sizeBytes(),
                upload.category().getDirectory()
        );

        auditService.logAction(
                principal.getId(),
                "REQUEST_UPLOAD_URL",
                "MEDIA_ASSET",
                r2Res.getStorageKey(),
                "Yêu cầu upload qua " + r2Res.getProvider() + " cho tệp: " + upload.filename() + " (" + upload.sizeBytes() + " bytes)",
                com.example.learning.platform.security.ClientIp.current()
        );

        AdminDto.UploadUrlResponse response = AdminDto.UploadUrlResponse.builder()
                .uploadUrl(r2Res.getUploadUrl())
                .uploadMethod(r2Res.getUploadMethod())
                .formFields(r2Res.getFormFields())
                .fileFieldName(r2Res.getFileFieldName())
                .mediaCategory(upload.category().name())
                .maxFileSizeBytes(uploadPolicy.maxBytes(upload.category()))
                .storageKey(r2Res.getStorageKey())
                .publicCdnUrl(r2Res.getPublicCdnUrl())
                .hlsStreamingUrl(r2Res.getHlsStreamingUrl())
                .expiresInSeconds(r2Res.getExpiresInSeconds())
                .provider(r2Res.getProvider())
                .isLiveConfigured(r2Res.isLiveConfigured())
                .message(r2Res.getMessage())
                .build();

        return ResponseEntity.ok(ApiResponse.success("Presigned URL đã sẵn sàng", response));
    }

    @GetMapping("/storage/status")
    @Operation(summary = "Kiểm tra cấu hình và trạng thái kết nối Cloudflare R2 / S3", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<StorageDto.StorageProviderInfo>> getStorageStatus() {
        return ResponseEntity.ok(ApiResponse.success(storageService.getProviderInfo()));
    }

    @PostMapping("/media/transcode/submit")
    @Operation(summary = "Đẩy tác vụ nén video HLS đa độ phân giải sang Golang Transcoder Worker qua Redis", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<java.util.Map<String, Object>>> submitTranscodeJob(
            @RequestBody AdminDto.TranscodeSubmitRequest req,
            @AuthenticationPrincipal UserPrincipal principal) {

        // Worker Go chỉ đọc được tệp từ R2/MinIO. Với Cloudinary, HLS do Cloudinary tự tạo (sp_auto),
        // nên không gửi job vào hàng đợi để tránh worker xử lý một tệp nó không tải được.
        if ("CLOUDINARY".equalsIgnoreCase(storageService.getProviderInfo().getActiveProvider())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT,
                    "Đang dùng Cloudinary: video được Cloudinary tự chuyển sang HLS, không cần worker nén video.");
        }

        String jobId = UUID.randomUUID().toString();
        String watermark = req.getWatermarkText() != null ? req.getWatermarkText() : "DMKLab Education K12";
        List<String> qualities = (req.getTargetQualities() != null && !req.getTargetQualities().isEmpty())
                ? req.getTargetQualities()
                : List.of("360p", "720p", "1080p");

        String callbackUrl = "http://backend:8080" + com.example.learning.platform.media.TranscodeCallbackController.PATH;

        java.util.Map<String, Object> jobData = new java.util.HashMap<>();
        jobData.put("jobId", jobId);
        jobData.put("lessonId", req.getLessonId() != null ? req.getLessonId().toString() : "");
        jobData.put("storageKey", req.getStorageKey());
        jobData.put("watermarkText", watermark);
        jobData.put("targetQualities", qualities);
        jobData.put("callbackUrl", callbackUrl);

        boolean queuedInRedis = false;
        if (redisTemplate != null) {
            try {
                com.fasterxml.jackson.databind.ObjectMapper mapper = new com.fasterxml.jackson.databind.ObjectMapper();
                redisTemplate.opsForList().rightPush("queue:video:transcode", mapper.writeValueAsString(jobData));
                queuedInRedis = true;
            } catch (Exception e) {
                // Redis is optional in dev
            }
        }

        UUID actorId = principal != null ? principal.getId() : UUID.fromString("11111111-1111-1111-1111-111111111111");
        auditService.logAction(
                actorId,
                "DISPATCH_TRANSCODE_JOB",
                "VIDEO_HLS",
                req.getStorageKey(),
                "Khởi chạy nén HLS Adaptive Bitrate qua Golang Worker (Job: " + jobId + ")",
                com.example.learning.platform.security.ClientIp.current()
        );

        java.util.Map<String, Object> res = new java.util.HashMap<>();
        res.put("jobId", jobId);
        res.put("status", queuedInRedis ? "QUEUED_IN_REDIS" : "SUBMITTED");
        res.put("targetQualities", qualities);
        res.put("workerService", "video-transcoder-worker (Golang 1.23 / Alpine)");

        return ResponseEntity.ok(ApiResponse.success("Đã tiếp nhận tác vụ nén video HLS thành công!", res));
    }

    @GetMapping("/security/ratelimit-stats")
    @Operation(summary = "Lấy thống kê hệ thống chống spam và giám sát Rate Limiting thời gian thực", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<RateLimiterService.RateLimitStats>> getRateLimitStats() {
        return ResponseEntity.ok(ApiResponse.success(rateLimiterService.getStats()));
    }

    @PostMapping("/security/ratelimit/unblock")
    @Operation(summary = "Mở khóa thủ công IP hoặc Key bị chặn Rate Limit", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<String>> unblockRateLimitKey(@RequestParam String key) {
        boolean unblocked = rateLimiterService.unblockKey(key);
        if (unblocked) {
            return ResponseEntity.ok(ApiResponse.success("Đã mở khóa thành công cho key: " + key));
        }
        return ResponseEntity.ok(ApiResponse.success("Key không bị khóa hoặc đã hết hạn: " + key));
    }

    @PostMapping("/users/{userId}/revoke-sessions")
    @Operation(summary = "Thu hồi toàn bộ phiên đăng nhập của người dùng qua JWT Blacklist", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<String>> revokeUserSessions(
            @PathVariable UUID userId,
            @AuthenticationPrincipal UserPrincipal principal) {
        jwtBlacklistService.revokeAllSessionsForUser(userId);
        sessionService.revokeAll(userId, null); // để danh sách thiết bị của người dùng cũng trống
        UUID actorId = principal != null ? principal.getId() : UUID.fromString("11111111-1111-1111-1111-111111111111");
        auditService.logAction(actorId, "REVOKE_ALL_SESSIONS", "USER", userId.toString(), "Thu hồi toàn bộ phiên đăng nhập của người dùng qua JWT Blacklist", com.example.learning.platform.security.ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Đã thu hồi thành công toàn bộ phiên đăng nhập của người dùng."));
    }

    @GetMapping("/cache/stats")
    @Operation(summary = "Lấy trạng thái và danh sách các namespace cache đang hoạt động", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<java.util.Map<String, Object>>> getCacheStats() {
        java.util.Map<String, Object> stats = new java.util.HashMap<>();
        RateLimiterService.RateLimitStats rlStats = rateLimiterService.getStats();
        stats.put("redisConnected", rlStats.isRedisConnected());
        stats.put("cacheType", rlStats.isRedisConnected() ? "Redis 7 Phân Tán (Cluster/Standalone)" : "In-Memory RAM Fallback");
        stats.put("activeNamespaces", cacheManager != null ? cacheManager.getCacheNames() : java.util.List.of());
        return ResponseEntity.ok(ApiResponse.success(stats));
    }

    @PostMapping("/cache/clear")
    @Operation(summary = "Xóa rỗng bộ nhớ đệm cache (toàn bộ hoặc theo namespace)", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<String>> clearCache(
            @RequestParam(required = false, defaultValue = "all") String namespace,
            @AuthenticationPrincipal UserPrincipal principal) {
        if (cacheManager == null) {
            return ResponseEntity.ok(ApiResponse.success("CacheManager chưa được khởi tạo."));
        }

        if ("all".equalsIgnoreCase(namespace)) {
            for (String name : cacheManager.getCacheNames()) {
                var cache = cacheManager.getCache(name);
                if (cache != null) cache.clear();
            }
            UUID actorId = principal != null ? principal.getId() : UUID.fromString("11111111-1111-1111-1111-111111111111");
            auditService.logAction(actorId, "CACHE_FLUSH_ALL", "SYSTEM", "ALL", "Đã xóa toàn bộ bộ đệm cache hệ thống", com.example.learning.platform.security.ClientIp.current());
            return ResponseEntity.ok(ApiResponse.success("Đã làm mới thành công toàn bộ cache hệ thống!"));
        } else {
            var cache = cacheManager.getCache(namespace);
            if (cache != null) {
                cache.clear();
                return ResponseEntity.ok(ApiResponse.success("Đã làm mới thành công namespace cache: " + namespace));
            }
            return ResponseEntity.ok(ApiResponse.error("Không tìm thấy namespace cache: " + namespace));
        }
    }
}
