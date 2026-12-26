package com.example.learning.platform.admin;

import com.example.learning.identity.entity.User;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.identity.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

/**
 * Kiểm tra cấu hình bảo mật thật của máy chủ đang chạy (không phải kịch bản dựng sẵn).
 * Chỉ báo trạng thái, không bao giờ trả về giá trị bí mật.
 */
@Service
@RequiredArgsConstructor
public class SecurityHealthService {

    public enum Status { PASS, WARN, FAIL }

    public record Check(String id, String title, Status status, String detail) {}

    public record Report(Instant checkedAt, List<Check> checks, int passed, int warnings, int failures, int score) {}

    /** Tài khoản mẫu từ migration seed (mật khẩu công khai "password123"); V10 đã khóa nếu chưa đổi mật khẩu. */
    static final List<UUID> SEED_ACCOUNT_IDS = List.of(
            UUID.fromString("11111111-1111-1111-1111-111111111111"),
            UUID.fromString("22222222-2222-2222-2222-222222222222"),
            UUID.fromString("33333333-3333-3333-3333-333333333333"));
    static final String SEED_PASSWORD_HASH = "$2a$10$xDOeSfV2URpqfXI/UZREW.xgCRiqLcYmH0zxYrJsRyE1Vn2mtYlJ.";

    private static final Set<String> PLACEHOLDER_SECRETS = Set.of(
            "replace_with_a_unique_random_secret_of_at_least_64_characters",
            "replace_with_a_separate_unique_random_internal_key",
            "minioadmin");

    private final Environment env;
    private final UserRepository userRepository;
    private final org.springframework.beans.factory.ObjectProvider<org.springframework.data.redis.core.StringRedisTemplate> redisProvider;

    @Transactional(readOnly = true)
    public Report run() {
        List<Check> checks = new ArrayList<>();
        checks.add(checkJwtSecret());
        checks.add(checkJwtLifetime());
        checks.add(checkInternalKey());
        checks.add(checkCors());
        checks.add(checkSeedAccounts());
        checks.add(checkAdmins());
        checks.add(checkBootstrapPassword());
        checks.add(checkMail());
        checks.add(checkStorage());
        checks.add(checkSso());
        checks.add(checkRedis());

        int pass = (int) checks.stream().filter(c -> c.status() == Status.PASS).count();
        int warn = (int) checks.stream().filter(c -> c.status() == Status.WARN).count();
        int fail = (int) checks.stream().filter(c -> c.status() == Status.FAIL).count();
        // Điểm đơn giản: đạt = 1, cảnh báo = 0.5, lỗi = 0.
        int score = checks.isEmpty() ? 0 : Math.round((pass + warn * 0.5f) * 100f / checks.size());
        return new Report(Instant.now(), checks, pass, warn, fail, score);
    }

    private String prop(String key) {
        String v = env.getProperty(key);
        return v == null ? "" : v.trim();
    }

    private Check checkJwtSecret() {
        String secret = prop("app.jwt.secret");
        if (PLACEHOLDER_SECRETS.contains(secret)) {
            return new Check("jwt-secret", "Khóa ký JWT", Status.FAIL, "JWT_SECRET vẫn là giá trị mẫu trong .env.example — đổi ngay và đăng nhập lại toàn bộ.");
        }
        long distinct = secret.chars().distinct().count();
        if (secret.length() < 64 || distinct < 16) {
            return new Check("jwt-secret", "Khóa ký JWT", Status.WARN, "JWT_SECRET quá ngắn hoặc ít ký tự khác nhau; nên dùng chuỗi ngẫu nhiên ≥ 64 ký tự.");
        }
        return new Check("jwt-secret", "Khóa ký JWT", Status.PASS, "Đủ dài (" + secret.length() + " ký tự) và không phải giá trị mẫu.");
    }

    private Check checkJwtLifetime() {
        long ms = env.getProperty("app.jwt.expiration-ms", Long.class, 86_400_000L);
        long minutes = ms / 60_000;
        if (minutes > 24 * 60) {
            return new Check("jwt-lifetime", "Thời hạn access token", Status.FAIL, "Access token sống " + minutes + " phút; quá dài nếu bị lộ.");
        }
        if (minutes > 60) {
            return new Check("jwt-lifetime", "Thời hạn access token", Status.WARN, "Access token sống " + minutes + " phút; nên ≤ 60 phút và dùng refresh token.");
        }
        return new Check("jwt-lifetime", "Thời hạn access token", Status.PASS, "Access token sống " + minutes + " phút.");
    }

    private Check checkInternalKey() {
        String key = prop("INTERNAL_API_KEY");
        if (key.isEmpty()) {
            return new Check("internal-key", "Khóa API nội bộ", Status.WARN, "INTERNAL_API_KEY chưa đặt: các API /internal/** đang bị từ chối hoàn toàn.");
        }
        if (PLACEHOLDER_SECRETS.contains(key) || key.length() < 32 || key.equals(prop("app.jwt.secret"))) {
            return new Check("internal-key", "Khóa API nội bộ", Status.FAIL, "INTERNAL_API_KEY là giá trị mẫu, quá ngắn hoặc trùng JWT_SECRET.");
        }
        return new Check("internal-key", "Khóa API nội bộ", Status.PASS, "Đã đặt, riêng biệt với khóa JWT.");
    }

    private Check checkCors() {
        String origins = prop("app.cors.allowed-origins");
        List<String> list = Arrays.stream(origins.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
        if (list.stream().anyMatch(o -> o.equals("*"))) {
            return new Check("cors", "CORS", Status.FAIL, "Cho phép mọi nguồn (*).");
        }
        boolean prod = Arrays.asList(env.getActiveProfiles()).contains("prod");
        if (prod && list.stream().anyMatch(o -> o.startsWith("http://"))) {
            return new Check("cors", "CORS", Status.WARN, "Đang chạy prod nhưng vẫn cho phép nguồn http:// (" + list.size() + " nguồn).");
        }
        return new Check("cors", "CORS", Status.PASS, list.size() + " nguồn được phép, không có ký tự đại diện *.");
    }

    private Check checkSeedAccounts() {
        long exposed = userRepository.findAllById(SEED_ACCOUNT_IDS).stream()
                .filter(User::isActive)
                .filter(u -> SEED_PASSWORD_HASH.equals(u.getPasswordHash()))
                .count();
        if (exposed > 0) {
            return new Check("seed-accounts", "Tài khoản mẫu", Status.FAIL, exposed + " tài khoản mẫu còn hoạt động với mật khẩu công khai.");
        }
        return new Check("seed-accounts", "Tài khoản mẫu", Status.PASS, "Không còn tài khoản mẫu nào dùng mật khẩu công khai.");
    }

    private Check checkAdmins() {
        long supers = userRepository.countByRole(UserRole.SUPER_ADMIN);
        long admins = userRepository.countByRole(UserRole.ADMIN);
        if (supers + admins == 0) {
            return new Check("admins", "Tài khoản quản trị", Status.FAIL, "Chưa có quản trị viên nào.");
        }
        if (supers + admins > 5) {
            return new Check("admins", "Tài khoản quản trị", Status.WARN, (supers + admins) + " tài khoản quản trị; nên giữ ít nhất có thể.");
        }
        return new Check("admins", "Tài khoản quản trị", Status.PASS, supers + " SUPER_ADMIN, " + admins + " ADMIN.");
    }

    private Check checkBootstrapPassword() {
        if (!prop("app.bootstrap-admin.password").isEmpty()) {
            return new Check("bootstrap", "Mật khẩu khởi tạo admin", Status.WARN, "ADMIN_BOOTSTRAP_PASSWORD vẫn còn trong môi trường; xóa sau khi đã đăng nhập và đổi mật khẩu.");
        }
        return new Check("bootstrap", "Mật khẩu khởi tạo admin", Status.PASS, "Không còn mật khẩu khởi tạo trong môi trường.");
    }

    private Check checkMail() {
        String provider = prop("app.mail.provider");
        if ("console".equalsIgnoreCase(provider)) {
            return new Check("mail", "Gửi email (mã đặt lại mật khẩu)", Status.WARN, "Đang ở chế độ console: mã OTP chỉ ghi vào log, người dùng không nhận được email.");
        }
        if (prop("app.mail.resend.api-key").isEmpty()) {
            return new Check("mail", "Gửi email (mã đặt lại mật khẩu)", Status.WARN, "RESEND_API_KEY chưa đặt: không gửi được email đặt lại mật khẩu.");
        }
        return new Check("mail", "Gửi email (mã đặt lại mật khẩu)", Status.PASS, "Resend đã cấu hình.");
    }

    private Check checkStorage() {
        String provider = prop("app.storage.provider").toLowerCase(Locale.ROOT);
        switch (provider) {
            case "cloudinary" -> {
                boolean ok = !prop("app.storage.cloudinary.cloud-name").isEmpty()
                        && !prop("app.storage.cloudinary.api-key").isEmpty()
                        && !prop("app.storage.cloudinary.api-secret").isEmpty();
                return ok
                        ? new Check("storage", "Lưu trữ tệp", Status.PASS, "Cloudinary đã có đủ thông tin cấu hình.")
                        : new Check("storage", "Lưu trữ tệp", Status.WARN, "Cloudinary thiếu CLOUD_NAME / API_KEY / API_SECRET: không tải lên được.");
            }
            case "r2" -> {
                boolean ok = !prop("app.storage.r2.access-key").isEmpty() && !prop("app.storage.r2.secret-key").isEmpty();
                return ok
                        ? new Check("storage", "Lưu trữ tệp", Status.PASS, "Cloudflare R2 đã cấu hình.")
                        : new Check("storage", "Lưu trữ tệp", Status.WARN, "R2 thiếu khóa truy cập.");
            }
            default -> {
                boolean defaultCreds = "minioadmin".equals(prop("app.storage.s3.secret-key"));
                return defaultCreds
                        ? new Check("storage", "Lưu trữ tệp", Status.FAIL, "S3/MinIO đang dùng mật khẩu mặc định minioadmin.")
                        : new Check("storage", "Lưu trữ tệp", Status.PASS, "S3/MinIO dùng khóa riêng.");
            }
        }
    }

    private Check checkSso() {
        List<String> enabled = new ArrayList<>();
        if (!prop("app.oauth.google.client-id").isEmpty()) enabled.add("Google");
        if (!prop("app.oauth.microsoft.client-id").isEmpty()) enabled.add("Microsoft 365");
        if (enabled.isEmpty()) {
            return new Check("sso", "Đăng nhập SSO", Status.WARN, "Chưa bật nhà cung cấp SSO nào (chỉ đăng nhập bằng mật khẩu).");
        }
        return new Check("sso", "Đăng nhập SSO", Status.PASS, "Đã bật: " + String.join(", ", enabled) + " (máy chủ xác minh chữ ký token).");
    }

    private Check checkRedis() {
        org.springframework.data.redis.core.StringRedisTemplate redis = redisProvider.getIfAvailable();
        if (redis != null) {
            try {
                var factory = redis.getConnectionFactory();
                if (factory != null) {
                    try (var conn = factory.getConnection()) {
                        conn.ping();
                    }
                    return new Check("redis", "Thu hồi phiên & giới hạn tần suất", Status.PASS, "Redis phản hồi: danh sách token thu hồi dùng chung giữa các máy chủ.");
                }
            } catch (RuntimeException e) {
                return new Check("redis", "Thu hồi phiên & giới hạn tần suất", Status.WARN, "Không kết nối được Redis; đang dùng dự phòng trong RAM.");
            }
        }
        return new Check("redis", "Thu hồi phiên & giới hạn tần suất", Status.WARN,
                "Không có Redis: token đã thu hồi chỉ lưu trong RAM của một máy chủ, mất khi khởi động lại.");
    }
}
