package com.example.learning.identity.service;

import com.example.learning.identity.entity.User;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.identity.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Tạo tài khoản quản trị đầu tiên từ biến môi trường, thay cho tài khoản "admin / password123"
 * công khai trong dữ liệu mẫu (đã bị khóa ở migration V10).
 *
 * Chỉ chạy khi hệ thống CHƯA có quản trị viên nào đang hoạt động. Khi đã có, biến môi trường bị
 * bỏ qua, nên không thể dùng nó để chiếm lại hay đặt lại mật khẩu admin về sau.
 */
@Slf4j
@Component
public class AdminBootstrap implements ApplicationRunner {

    static final int MIN_PASSWORD_LENGTH = 12;
    private static final List<UserRole> ADMIN_ROLES = List.of(UserRole.ADMIN, UserRole.SUPER_ADMIN);
    private static final Set<String> WEAK = Set.of("password123", "admin123", "123456789012", "changeme1234", "password1234");

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final String email;
    private final String password;
    private final String fullName;

    public AdminBootstrap(UserRepository userRepository,
                          BCryptPasswordEncoder passwordEncoder,
                          @Value("${app.bootstrap-admin.email:}") String email,
                          @Value("${app.bootstrap-admin.password:}") String password,
                          @Value("${app.bootstrap-admin.full-name:Quản trị viên}") String fullName) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.email = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        this.password = password == null ? "" : password;
        this.fullName = (fullName == null || fullName.isBlank()) ? "Quản trị viên" : fullName.trim();
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (userRepository.existsByRoleInAndActiveTrue(ADMIN_ROLES)) {
            if (!email.isEmpty()) {
                log.info("[ADMIN_BOOTSTRAP] Đã có quản trị viên đang hoạt động, bỏ qua ADMIN_BOOTSTRAP_EMAIL. "
                        + "Có thể xóa ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD khỏi .env.");
            }
            return;
        }
        if (email.isEmpty() || password.isEmpty()) {
            log.warn("[ADMIN_BOOTSTRAP] Chưa có tài khoản quản trị nào đang hoạt động. Đặt ADMIN_BOOTSTRAP_EMAIL và "
                    + "ADMIN_BOOTSTRAP_PASSWORD (tối thiểu {} ký tự) rồi khởi động lại backend để tạo admin đầu tiên.",
                    MIN_PASSWORD_LENGTH);
            return;
        }
        if (!email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
            log.error("[ADMIN_BOOTSTRAP] ADMIN_BOOTSTRAP_EMAIL không phải email hợp lệ, không tạo admin.");
            return;
        }
        if (password.length() < MIN_PASSWORD_LENGTH || WEAK.contains(password.toLowerCase(Locale.ROOT))) {
            log.error("[ADMIN_BOOTSTRAP] ADMIN_BOOTSTRAP_PASSWORD quá yếu (cần ít nhất {} ký tự, không dùng mật khẩu phổ biến), "
                    + "không tạo admin.", MIN_PASSWORD_LENGTH);
            return;
        }

        User admin = userRepository.findByEmail(email).orElse(null);
        if (admin == null) {
            admin = User.builder()
                    .username(uniqueUsername(email))
                    .email(email)
                    .fullName(fullName)
                    .avatarUrl("https://api.dicebear.com/7.x/bottts/svg?seed=admin")
                    .bio("Quản trị viên hệ thống")
                    .build();
        }
        admin.setRole(UserRole.SUPER_ADMIN);
        admin.setActive(true);
        admin.setPasswordHash(passwordEncoder.encode(password));
        userRepository.save(admin);
        log.warn("[ADMIN_BOOTSTRAP] Đã tạo tài khoản SUPER_ADMIN cho {}. Hãy đăng nhập, rồi xóa ADMIN_BOOTSTRAP_PASSWORD khỏi .env.",
                email);
    }

    private String uniqueUsername(String email) {
        String base = email.substring(0, email.indexOf('@')).replaceAll("[^a-zA-Z0-9_.]", "");
        if (base.length() < 3) base = "admin";
        if (base.length() > 40) base = base.substring(0, 40);
        String candidate = base;
        int i = 1;
        while (userRepository.existsByUsername(candidate)) {
            candidate = base + "_" + i++;
        }
        return candidate;
    }
}
