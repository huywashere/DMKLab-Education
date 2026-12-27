package com.example.learning.identity.service;

import com.example.learning.ai.repository.ChatMessageRepository;
import com.example.learning.ai.repository.ChatSessionRepository;
import com.example.learning.identity.entity.User;
import com.example.learning.identity.repository.LoginSessionRepository;
import com.example.learning.identity.repository.UserRepository;
import com.example.learning.platform.email.EmailService;
import com.example.learning.platform.security.OneTimeCodeService;
import com.example.learning.platform.security.ShortLivedStore;
import com.example.learning.progress.repository.LearningProgressRepository;
import com.example.learning.progress.service.StudyDataService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.Year;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Quyền của chủ tài khoản đối với dữ liệu của mình: xác minh email, đồng ý của phụ huynh cho trẻ em
 * (Nghị định 13/2023/NĐ-CP: trẻ em là người dưới 16 tuổi), tải dữ liệu và xoá tài khoản.
 */
@Slf4j
@Service
public class AccountService {

    public static final int CHILD_AGE_LIMIT = 16;
    private static final Duration EMAIL_CODE_TTL = Duration.ofMinutes(15);
    private static final Duration CONSENT_LINK_TTL = Duration.ofDays(7);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final OneTimeCodeService codes;
    private final ShortLivedStore store;
    private final LearningProgressRepository progressRepository;
    private final ChatSessionRepository chatSessionRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final LoginSessionRepository loginSessionRepository;
    private final StudyDataService studyDataService;
    private final String frontendUrl;

    public AccountService(UserRepository userRepository, BCryptPasswordEncoder passwordEncoder, EmailService emailService,
                          OneTimeCodeService codes, ShortLivedStore store, LearningProgressRepository progressRepository,
                          ChatSessionRepository chatSessionRepository, ChatMessageRepository chatMessageRepository,
                          LoginSessionRepository loginSessionRepository, StudyDataService studyDataService,
                          @Value("${app.frontend-url:https://dmklab.edu.vn}") String frontendUrl) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
        this.codes = codes;
        this.store = store;
        this.progressRepository = progressRepository;
        this.chatSessionRepository = chatSessionRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.loginSessionRepository = loginSessionRepository;
        this.studyDataService = studyDataService;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    /** Tuổi tính theo năm sinh (giờ Việt Nam): dưới 16 là trẻ em theo Luật Trẻ em 2016. */
    public static boolean isChild(Integer birthYear) {
        return birthYear != null && Year.now(ZoneId.of("Asia/Ho_Chi_Minh")).getValue() - birthYear < CHILD_AGE_LIMIT;
    }

    // ---------- Xác minh email ----------

    public void sendEmailVerificationCode(User user) {
        if (user.isEmailVerified()) throw new IllegalStateException("Email đã được xác minh.");
        String code = codes.issue("verify-email", user.getId().toString(), EMAIL_CODE_TTL);
        String html = "<p>Chào " + HtmlUtils.htmlEscape(user.getFullName(), "UTF-8") + ",</p>"
                + "<p>Mã xác minh email DMKLab của bạn là:</p>"
                + "<p style=\"font-size:28px;font-weight:bold;letter-spacing:6px\">" + code + "</p>"
                + "<p>Mã có hiệu lực 15 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>";
        emailService.sendEmail(user.getEmail(), "Mã xác minh email DMKLab: " + code, html);
    }

    @Transactional
    public void verifyEmail(User user, String code) {
        if (user.isEmailVerified()) return;
        switch (codes.verify("verify-email", user.getId().toString(), code)) {
            case TOO_MANY_ATTEMPTS -> throw new IllegalArgumentException("Nhập sai mã quá nhiều lần. Vui lòng gửi lại mã mới.");
            case INVALID -> throw new IllegalArgumentException("Mã xác minh không đúng hoặc đã hết hạn.");
            case OK -> { }
        }
        user.setEmailVerified(true);
        userRepository.save(user);
    }

    // ---------- Đồng ý của phụ huynh ----------

    /** Gửi link xác nhận tới email phụ huynh; link là chuỗi ngẫu nhiên 256 bit, hết hạn sau 7 ngày. */
    public void sendParentConsentRequest(User child) {
        if (!"PENDING".equals(child.getConsentStatus()) || child.getParentEmail() == null) return;
        byte[] raw = new byte[32];
        RANDOM.nextBytes(raw);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        store.put("consent:" + token, child.getId().toString(), CONSENT_LINK_TTL);
        String link = frontendUrl + "/parent-consent?token=" + token;
        String html = "<p>Kính gửi Quý phụ huynh,</p>"
                + "<p>Học sinh <b>" + HtmlUtils.htmlEscape(child.getFullName(), "UTF-8") + "</b> (tên đăng nhập "
                + HtmlUtils.htmlEscape(child.getUsername(), "UTF-8") + ") vừa tạo tài khoản học tập trên DMKLab và ghi email này là email phụ huynh.</p>"
                + "<p>Theo Nghị định 13/2023/NĐ-CP, việc xử lý dữ liệu cá nhân của trẻ em dưới 16 tuổi cần sự đồng ý của cha mẹ hoặc người giám hộ. "
                + "DMKLab lưu họ tên, email, tiến độ học và nội dung trò chuyện với gia sư AI để phục vụ việc học.</p>"
                + "<p><a href=\"" + link + "\">Xem và xác nhận tại đây</a> (link có hiệu lực 7 ngày).</p>"
                + "<p>Nếu Quý phụ huynh không biết về tài khoản này, xin chọn \"Không đồng ý\" trong link trên; tài khoản sẽ bị khoá.</p>";
        emailService.sendEmail(child.getParentEmail(), "Xác nhận đồng ý cho con học trên DMKLab", html);
    }

    /** Thông tin tối thiểu hiển thị cho phụ huynh trước khi quyết định. */
    public Map<String, String> describeConsentRequest(String token) {
        User child = findByConsentToken(token);
        return Map.of("fullName", child.getFullName(), "username", child.getUsername(), "status", child.getConsentStatus());
    }

    /** Phụ huynh đồng ý hoặc từ chối; từ chối thì khoá tài khoản. Trả về user để controller thu hồi phiên. */
    @Transactional
    public User decideConsent(String token, boolean approve) {
        User child = findByConsentToken(token);
        store.delete("consent:" + token);
        child.setConsentStatus(approve ? "GRANTED" : "DENIED");
        child.setConsentUpdatedAt(Instant.now());
        if (!approve) child.setActive(false);
        return userRepository.save(child);
    }

    private User findByConsentToken(String token) {
        String userId = token == null ? null : store.get("consent:" + token).orElse(null);
        if (userId == null) throw new IllegalArgumentException("Link xác nhận không hợp lệ hoặc đã hết hạn.");
        return userRepository.findById(UUID.fromString(userId))
                .orElseThrow(() -> new IllegalArgumentException("Link xác nhận không hợp lệ hoặc đã hết hạn."));
    }

    // ---------- Tải dữ liệu và xoá tài khoản ----------

    /** Toàn bộ dữ liệu cá nhân của tài khoản, dạng JSON đọc được. Không gồm mật khẩu hay bí mật 2FA. */
    @Transactional(readOnly = true)
    public Map<String, Object> exportData(User user) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("exportedAt", Instant.now());
        Map<String, Object> profile = new LinkedHashMap<>();
        profile.put("id", user.getId());
        profile.put("username", user.getUsername());
        profile.put("email", user.getEmail());
        profile.put("emailVerified", user.isEmailVerified());
        profile.put("fullName", user.getFullName());
        profile.put("role", user.getRole().name());
        profile.put("bio", user.getBio());
        profile.put("avatarUrl", user.getAvatarUrl());
        profile.put("birthYear", user.getBirthYear());
        profile.put("parentEmail", user.getParentEmail());
        profile.put("consentStatus", user.getConsentStatus());
        profile.put("twoFactorEnabled", user.isTotpEnabled());
        profile.put("energyPoints", user.getEnergyPoints());
        profile.put("streakDays", user.getStreakDays());
        profile.put("createdAt", user.getCreatedAt());
        out.put("profile", profile);

        out.put("learningProgress", progressRepository.findByUserId(user.getId()).stream().map(p -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("lessonId", p.getLessonId());
            m.put("positionSeconds", p.getPositionSeconds());
            m.put("completed", p.isCompleted());
            m.put("masteryLevel", p.getMasteryLevel());
            m.put("lastAccessedAt", p.getLastAccessedAt());
            m.put("completedAt", p.getCompletedAt());
            return m;
        }).toList());

        List<Map<String, Object>> chats = new ArrayList<>();
        for (var session : chatSessionRepository.findByUserIdOrderByCreatedAtAsc(user.getId())) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("title", session.getTitle());
            m.put("type", session.getSessionType());
            m.put("createdAt", session.getCreatedAt());
            m.put("messages", chatMessageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId()).stream()
                    .map(msg -> Map.of("role", msg.getSenderRole(), "content", msg.getContent(),
                            "createdAt", String.valueOf(msg.getCreatedAt())))
                    .toList());
            chats.add(m);
        }
        out.put("aiChats", chats);
        out.put("studyData", studyDataService.get(user.getId()));

        out.put("loginSessions", loginSessionRepository
                .findByUserIdAndRevokedAtIsNullAndExpiresAtAfterOrderByLastUsedAtDesc(user.getId(), Instant.now()).stream()
                .map(s -> Map.of("device", String.valueOf(s.getUserAgent()), "ip", String.valueOf(s.getIpAddress()),
                        "createdAt", String.valueOf(s.getCreatedAt()), "lastUsedAt", String.valueOf(s.getLastUsedAt())))
                .toList());
        return out;
    }

    /**
     * Xoá tài khoản: xoá nội dung trò chuyện AI và ẩn danh hoá hồ sơ (họ tên, email, ảnh, giới thiệu, 2FA).
     * Giữ lại dòng users đã ẩn danh vì tiến độ học, nhật ký kiểm toán và thống kê lớp tham chiếu tới nó.
     */
    @Transactional
    public void deleteAccount(User user, String password) {
        if (password == null || !passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new IllegalArgumentException("Mật khẩu không đúng.");
        }
        for (var session : chatSessionRepository.findByUserIdOrderByCreatedAtAsc(user.getId())) {
            chatMessageRepository.deleteAll(chatMessageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId()));
            chatSessionRepository.delete(session);
        }
        studyDataService.delete(user.getId());
        String tag = user.getId().toString().substring(0, 8);
        user.setUsername("deleted_" + tag);
        user.setEmail("deleted_" + user.getId() + "@deleted.invalid");
        user.setFullName("Tài khoản đã xoá");
        user.setAvatarUrl(null);
        user.setBio(null);
        user.setBirthYear(null);
        user.setParentEmail(null);
        user.setTotpEnabled(false);
        user.setTotpSecret(null);
        user.setTotpRecoveryCodes(null);
        user.setTotpLastStep(null);
        user.setEmailVerified(false);
        // Mật khẩu ngẫu nhiên không ai biết: không đăng nhập lại được kể cả qua quên mật khẩu (email đã bị thay).
        byte[] raw = new byte[32];
        RANDOM.nextBytes(raw);
        user.setPasswordHash(passwordEncoder.encode(Base64.getEncoder().encodeToString(raw)));
        user.setActive(false);
        userRepository.save(user);
        log.info("[ACCOUNT] Tài khoản {} đã được xoá theo yêu cầu của chủ tài khoản", user.getId());
    }
}
