package com.example.learning.identity.service;

import com.example.learning.identity.dto.AuthDto;
import com.example.learning.identity.entity.User;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.identity.repository.UserRepository;
import com.example.learning.platform.email.EmailService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final EmailService emailService;
    /** Khoá đăng nhập: Redis (còn sau khi khởi động lại, dùng chung nhiều máy chủ) hoặc bộ nhớ. */
    private final com.example.learning.platform.security.ShortLivedStore store;
    private final com.example.learning.platform.security.OneTimeCodeService codes;

    @Transactional(readOnly = true)
    public List<User> findAll() {
        return userRepository.findAll();
    }

    /** Kiểm tra bằng một truy vấn EXISTS thay vì tải toàn bộ bảng users. */
    @Transactional(readOnly = true)
    public boolean existsByEmail(String email) {
        return email != null && userRepository.existsByEmail(email.toLowerCase().trim());
    }

    @Transactional(readOnly = true)
    public User findById(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng: " + id));
    }

    @Transactional(readOnly = true)
    @org.springframework.cache.annotation.Cacheable(value = com.example.learning.platform.config.CacheConfig.CACHE_USER_PROFILES, key = "#id.toString()")
    public AuthDto.UserDto getUserProfile(UUID id) {
        return toDto(findById(id));
    }

    @Transactional
    public User register(AuthDto.RegisterRequest req) {
        checkPasswordStrength(req.getPassword(), req.getUsername(), req.getEmail());
        if (userRepository.existsByEmail(req.getEmail())) {
            throw new RuntimeException("Email đã được sử dụng: " + req.getEmail());
        }
        if (userRepository.existsByUsername(req.getUsername())) {
            throw new RuntimeException("Tên đăng nhập đã tồn tại: " + req.getUsername());
        }

        UserRole role = UserRole.STUDENT;
        if (req.getRole() != null && !req.getRole().isBlank()) {
            role = switch (req.getRole().toUpperCase()) {
                case "STUDENT" -> UserRole.STUDENT;
                case "TEACHER" -> UserRole.TEACHER;
                case "PARENT" -> UserRole.PARENT;
                default -> throw new IllegalArgumentException("Vai trò đăng ký không hợp lệ");
            };
        }

        // Nghị định 13/2023: học sinh dưới 16 tuổi cần cha mẹ đồng ý; tài khoản vẫn học được trong lúc chờ.
        boolean child = role == UserRole.STUDENT && AccountService.isChild(req.getBirthYear());
        if (req.getBirthYear() != null && (req.getBirthYear() < 1900 || req.getBirthYear() > java.time.Year.now().getValue())) {
            throw new IllegalArgumentException("Năm sinh không hợp lệ");
        }
        String parentEmail = req.getParentEmail() == null || req.getParentEmail().isBlank() ? null : req.getParentEmail().trim();
        if (child && parentEmail == null) {
            throw new IllegalArgumentException("Học sinh dưới " + AccountService.CHILD_AGE_LIMIT + " tuổi cần nhập email của phụ huynh để phụ huynh xác nhận đồng ý.");
        }
        if (child && parentEmail.equalsIgnoreCase(req.getEmail().trim())) {
            throw new IllegalArgumentException("Email phụ huynh phải khác email của học sinh.");
        }

        String defaultAvatar = "https://api.dicebear.com/7.x/avataaars/svg?seed=" + req.getUsername();

        User user = User.builder()
                .username(req.getUsername())
                .email(req.getEmail())
                .passwordHash(passwordEncoder.encode(req.getPassword()))
                .fullName(req.getFullName())
                .role(role)
                .avatarUrl(defaultAvatar)
                .bio("Chào mừng bạn đến với DMKLab Education K-12!")
                .energyPoints(1000)
                .streakDays(1)
                .birthYear(req.getBirthYear())
                .parentEmail(child ? parentEmail : null)
                .consentStatus(child ? "PENDING" : "NOT_REQUIRED")
                .active(true)
                .build();

        return userRepository.save(user);
    }

    static final String BAD_CREDENTIALS = "Sai tên đăng nhập hoặc mật khẩu.";
    private static final int MAX_FAILED_ATTEMPTS = 5;
    private static final java.time.Duration LOCKOUT = java.time.Duration.ofMinutes(15);

    public User authenticate(String usernameOrEmail, String password) {
        // Khoá theo tài khoản + IP: người khác gõ sai không khoá được tài khoản của học sinh;
        // dò mật khẩu từ nhiều IP đã bị giới hạn tốc độ (RateLimitPolicy.AUTH_LOGIN) chặn.
        String key = lockKey(usernameOrEmail, com.example.learning.platform.security.ClientIp.current());
        // shortcut: đọc rồi ghi không nguyên tử, vài yêu cầu song song có thể thử thêm 1-2 lần; giới hạn tốc độ theo IP vẫn chặn.
        int attempts = store.get(key).map(Integer::parseInt).orElse(0);
        if (attempts >= MAX_FAILED_ATTEMPTS) {
            throw new RuntimeException("Đăng nhập sai quá " + MAX_FAILED_ATTEMPTS + " lần. Vui lòng thử lại sau " + LOCKOUT.toMinutes() + " phút.");
        }

        User user = userRepository.findByEmail(usernameOrEmail)
                .orElseGet(() -> userRepository.findByUsername(usernameOrEmail).orElse(null));

        // Cùng một thông báo cho "không có tài khoản" và "sai mật khẩu" để không lộ email nào đã đăng ký.
        // Kiểm tra mật khẩu trước khi báo "vô hiệu hoá" vì lý do tương tự.
        if (user == null || !passwordEncoder.matches(password, user.getPasswordHash())) {
            store.put(key, String.valueOf(attempts + 1), LOCKOUT);
            throw new RuntimeException(BAD_CREDENTIALS);
        }
        if (!user.isActive()) {
            throw new RuntimeException("Tài khoản đã bị vô hiệu hóa");
        }
        store.delete(key);
        return user;
    }

    private static String lockKey(String usernameOrEmail, String ip) {
        return "lock:" + usernameOrEmail.toLowerCase().trim() + "|" + ip;
    }

    /** Bỏ hồ sơ đã cache sau khi đổi 2FA, xác minh email hay trạng thái tài khoản, để /auth/me trả dữ liệu mới. */
    @org.springframework.cache.annotation.CacheEvict(value = com.example.learning.platform.config.CacheConfig.CACHE_USER_PROFILES, key = "#userId.toString()")
    public void evictProfile(UUID userId) {
    }

    @Transactional
    @org.springframework.cache.annotation.CacheEvict(value = com.example.learning.platform.config.CacheConfig.CACHE_USER_PROFILES, key = "#userId.toString()")
    public AuthDto.UserDto updateProfile(UUID userId, AuthDto.UpdateProfileRequest req) {
        User user = findById(userId);
        if (req.getFullName() != null && !req.getFullName().isBlank()) {
            user.setFullName(req.getFullName());
        }
        if (req.getAvatarUrl() != null && !req.getAvatarUrl().isBlank()) {
            user.setAvatarUrl(req.getAvatarUrl());
        }
        if (req.getBio() != null) {
            user.setBio(req.getBio());
        }
        return toDto(userRepository.save(user));
    }

    @Transactional
    @org.springframework.cache.annotation.CacheEvict(value = com.example.learning.platform.config.CacheConfig.CACHE_USER_PROFILES, key = "#userId.toString()")
    public void changePassword(UUID userId, String oldPassword, String newPassword) {
        User user = findById(userId);
        if (!passwordEncoder.matches(oldPassword, user.getPasswordHash())) {
            throw new RuntimeException("Mật khẩu hiện tại không chính xác");
        }
        checkPasswordStrength(newPassword, user.getUsername(), user.getEmail());
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    /** Mã OTP đặt lại mật khẩu: chỉ gửi qua email, hết hạn sau 15 phút, tối đa 5 lần nhập sai. */
    static final java.time.Duration OTP_TTL = java.time.Duration.ofMinutes(15);
    private static final String PURPOSE_RESET = "reset";

    private java.util.Optional<User> findByEmailIgnoreCase(String email) {
        if (email == null || email.isBlank()) return java.util.Optional.empty();
        String key = email.toLowerCase().trim();
        return userRepository.findByEmail(key).or(() -> userRepository.findByEmail(email.trim()));
    }

    /**
     * Gửi mã OTP tới email nếu tài khoản tồn tại và đang hoạt động.
     * Không bao giờ trả mã về cho người gọi, và không cho biết email có tồn tại hay không:
     * nếu không, ai biết email của người khác cũng đặt lại được mật khẩu của họ.
     */
    public void requestPasswordReset(String email) {
        java.util.Optional<User> found = findByEmailIgnoreCase(email);
        if (found.isEmpty() || !found.get().isActive()) {
            log.info("[PASSWORD_RESET] Bỏ qua yêu cầu cho email không có hoặc đã bị khóa");
            return;
        }
        User user = found.get();
        String otp = codes.issue(PURPOSE_RESET, user.getEmail(), OTP_TTL);

        try {
            emailService.sendPasswordResetOtpEmail(user.getEmail(), user.getFullName(), otp);
        } catch (Exception e) {
            log.warn("Không thể gửi email OTP qua email service: {}", e.getMessage());
        }
    }

    /** Tài khoản có email này tồn tại nhưng chưa xác minh: chủ email thật đăng nhập SSO sẽ nhận lại nó (xem dưới). */
    public boolean isUnverifiedAccount(String email) {
        return email != null && userRepository.findByEmail(email.toLowerCase().trim())
                .map(u -> !u.isEmailVerified()).orElse(false);
    }

    @Transactional
    public User registerOrLoginOAuth(AuthDto.OAuthLoginRequest req) {
        String email = req.getEmail().toLowerCase().trim();
        // Email lấy từ token đã được Google/Microsoft xác minh: coi như đã xác minh.
        return userRepository.findByEmail(email).map(existing -> {
            if (!existing.isEmailVerified()) {
                // Ai cũng đăng ký được bằng email của người khác. Chủ email thật nay đã chứng minh quyền sở hữu,
                // nên huỷ mật khẩu và 2FA do người đăng ký trước đặt; nếu không, kẻ đó vẫn đăng nhập được vào đây.
                existing.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
                existing.setTotpEnabled(false);
                existing.setTotpSecret(null);
                existing.setTotpRecoveryCodes(null);
                existing.setEmailVerified(true);
                userRepository.save(existing);
            }
            return existing;
        }).orElseGet(() -> {
            // Tự động cấp tài khoản học sinh / giáo viên K-12
            String baseUsername = email.split("@")[0].replaceAll("[^a-zA-Z0-9_.]", "");
            if (baseUsername.length() < 3) baseUsername = "user_" + baseUsername;
            String username = baseUsername;
            int counter = 1;
            while (userRepository.existsByUsername(username)) {
                username = baseUsername + "_" + counter++;
            }

            // Tự động nhận diện vai trò
            // Tài khoản tự tạo qua SSO chỉ được là học sinh/giáo viên/phụ huynh, giống đăng ký thường:
            // không bao giờ để người gọi tự cấp quyền ADMIN/SUPER_ADMIN.
            UserRole role = UserRole.STUDENT;
            if (req.getRole() != null && !req.getRole().isBlank()) {
                role = switch (req.getRole().trim().toUpperCase()) {
                    case "TEACHER" -> UserRole.TEACHER;
                    case "PARENT" -> UserRole.PARENT;
                    default -> UserRole.STUDENT;
                };
            } else if (email.contains("gv") || email.contains("teacher") || email.contains("giaovien") || 
                       (req.getFullName() != null && (req.getFullName().toLowerCase().startsWith("thầy") || req.getFullName().toLowerCase().startsWith("cô")))) {
                role = UserRole.TEACHER;
            }

            String avatar = (req.getAvatarUrl() != null && !req.getAvatarUrl().isBlank())
                    ? req.getAvatarUrl()
                    : "https://api.dicebear.com/7.x/avataaars/svg?seed=" + username;

            String fullName = (req.getFullName() != null && !req.getFullName().isBlank())
                    ? req.getFullName()
                    : username;

            String providerName = (req.getProvider() != null) ? req.getProvider().toUpperCase() : "SSO";

            User newUser = User.builder()
                    .username(username)
                    .email(email)
                    .passwordHash(passwordEncoder.encode(UUID.randomUUID().toString())) // Khóa mật khẩu ngẫu nhiên
                    .fullName(fullName)
                    .role(role)
                    .avatarUrl(avatar)
                    .bio("Tài khoản trường học xác thực 1-Click qua " + providerName + " (" + email + ")")
                    .energyPoints(1000)
                    .streakDays(1)
                    .emailVerified(true)
                    .active(true)
                    .build();

            log.info("[SSO_AUTO_PROVISION] Đã tự động tạo tài khoản K-12 cho: {} (Email: {}, Role: {})", username, email, role);
            return userRepository.save(newUser);
        });
    }

    @Transactional
    public UUID resetPasswordWithOtp(String email, String otp, String newPassword) {
        final String invalid = "Mã OTP không hợp lệ hoặc đã hết hạn!";
        checkPasswordStrength(newPassword, email);
        if (email == null || email.isBlank()) throw new RuntimeException(invalid);
        switch (codes.verify(PURPOSE_RESET, email, otp)) {
            case TOO_MANY_ATTEMPTS -> throw new RuntimeException("Nhập sai mã OTP quá nhiều lần. Vui lòng yêu cầu mã mới.");
            case INVALID -> throw new RuntimeException(invalid);
            case OK -> { }
        }

        User user = findByEmailIgnoreCase(email).filter(User::isActive)
                .orElseThrow(() -> new RuntimeException(invalid));
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        // Người dùng tự khoá mình vì gõ sai rồi đặt lại mật khẩu từ chính máy đó: gỡ khoá để đăng nhập được ngay.
        String ip = com.example.learning.platform.security.ClientIp.current();
        store.delete(lockKey(user.getEmail(), ip));
        store.delete(lockKey(user.getUsername(), ip));
        return user.getId();
    }

    /** Mật khẩu phổ biến nhất trong các vụ lộ dữ liệu: bị dò trước tiên. */
    private static final java.util.Set<String> COMMON_PASSWORDS = java.util.Set.of(
            "12345678", "123456789", "1234567890", "password", "password1", "password123", "qwerty123",
            "qwertyui", "11111111", "00000000", "88888888", "abc12345", "abcd1234", "iloveyou", "matkhau123",
            "123123123", "admin123", "12341234", "1q2w3e4r", "zxcvbnm1", "dmklab123", "hocsinh123");

    /**
     * Độ dài đã được @Size kiểm tra ở DTO; ở đây chặn thêm: quá 72 byte (bcrypt bỏ phần sau 72 byte,
     * chữ có dấu tốn 2-3 byte), mật khẩu phổ biến, và mật khẩu chứa tên đăng nhập/email.
     */
    static void checkPasswordStrength(String password, String... identifiers) {
        if (password == null || password.length() < 8) {
            throw new IllegalArgumentException("Mật khẩu phải có ít nhất 8 ký tự");
        }
        if (password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Mật khẩu quá dài (tối đa 72 byte, chữ có dấu tính 2-3 byte)");
        }
        String lower = password.toLowerCase(java.util.Locale.ROOT);
        if (COMMON_PASSWORDS.contains(lower) || lower.chars().distinct().count() < 4) {
            throw new IllegalArgumentException("Mật khẩu quá dễ đoán. Hãy dùng một cụm từ riêng của em");
        }
        for (String id : identifiers) {
            if (id == null) continue;
            String name = id.toLowerCase(java.util.Locale.ROOT);
            if (name.contains("@")) name = name.substring(0, name.indexOf('@'));
            if (name.length() >= 3 && lower.contains(name)) {
                throw new IllegalArgumentException("Mật khẩu không được chứa tên đăng nhập hoặc email");
            }
        }
    }

    public AuthDto.UserDto toDto(User user) {
        return AuthDto.UserDto.builder()
                .id(user.getId().toString())
                .username(user.getUsername())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole().name())
                .avatarUrl(user.getAvatarUrl())
                .bio(user.getBio())
                .energyPoints(user.getEnergyPoints())
                .streakDays(user.getStreakDays())
                .createdAt(user.getCreatedAt())
                .twoFactorEnabled(user.isTotpEnabled())
                .emailVerified(user.isEmailVerified())
                .consentStatus(user.getConsentStatus())
                .build();
    }
}
