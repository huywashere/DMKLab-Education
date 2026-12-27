package com.example.learning.identity.service;

import com.example.learning.identity.entity.User;
import com.example.learning.identity.repository.UserRepository;
import com.example.learning.platform.security.ShortLivedStore;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.function.LongSupplier;

/**
 * Xác thực 2 lớp bằng ứng dụng Authenticator (TOTP, RFC 6238: HMAC-SHA1, 6 số, bước 30 giây, lệch ±1 bước).
 * Bí mật lưu đã mã hoá AES-GCM; mã dự phòng dùng một lần, lưu bcrypt.
 */
@Service
public class TotpService {

    private static final String ISSUER = "DMKLab";
    private static final int RECOVERY_CODE_COUNT = 8;
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final char[] BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".toCharArray();

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final SecretKeySpec encryptionKey;
    private final ShortLivedStore store;

    private static final int MAX_FAILURES = 5;
    private static final Duration LOCKOUT = Duration.ofMinutes(15);

    /** Đồng hồ (ms) tách riêng để test. */
    LongSupplier clock = System::currentTimeMillis;

    public TotpService(UserRepository userRepository, BCryptPasswordEncoder passwordEncoder, ShortLivedStore store,
                       @Value("${app.totp.encryption-key:}") String totpKey,
                       @Value("${app.jwt.secret}") String jwtSecret) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.store = store;
        // shortcut: mặc định khoá suy ra từ JWT_SECRET; đổi JWT_SECRET thì mọi người phải thiết lập lại 2FA.
        // Đặt TOTP_ENCRYPTION_KEY riêng khi muốn đổi JWT_SECRET độc lập.
        // Biến môi trường đặt nhưng rỗng cũng phải lùi về JWT_SECRET, không thì khoá là chuỗi ai cũng biết.
        String keyMaterial = totpKey == null || totpKey.isBlank() ? jwtSecret : totpKey;
        if (keyMaterial == null || keyMaterial.length() < 32) {
            throw new IllegalStateException("Cần TOTP_ENCRYPTION_KEY hoặc JWT_SECRET dài ít nhất 32 ký tự");
        }
        this.encryptionKey = new SecretKeySpec(sha256("dmk-totp:" + keyMaterial), "AES");
    }

    public record Setup(String secret, String otpauthUri) {}

    /** Tạo bí mật mới (chưa bật) để người dùng quét vào ứng dụng Authenticator. */
    @Transactional
    public Setup beginSetup(User user) {
        if (user.isTotpEnabled()) throw new IllegalStateException("Xác thực 2 lớp đã được bật.");
        byte[] raw = new byte[20];
        RANDOM.nextBytes(raw);
        String secret = base32(raw);
        user.setTotpSecret(encrypt(secret));
        userRepository.save(user);
        String label = URLEncoder.encode(ISSUER + ":" + user.getUsername(), StandardCharsets.UTF_8).replace("+", "%20");
        return new Setup(secret, "otpauth://totp/" + label + "?secret=" + secret + "&issuer=" + ISSUER + "&digits=6&period=30");
    }

    /** Bật 2FA sau khi người dùng nhập đúng mã đầu tiên; trả về mã dự phòng (chỉ hiện một lần). */
    @Transactional
    public List<String> enable(User user, String code) {
        if (user.isTotpEnabled()) throw new IllegalStateException("Xác thực 2 lớp đã được bật.");
        if (user.getTotpSecret() == null) throw new IllegalStateException("Hãy bắt đầu thiết lập trước.");
        throttled(user, () -> checkTotp(user, code));
        List<String> plain = new ArrayList<>();
        List<String> hashed = new ArrayList<>();
        for (int i = 0; i < RECOVERY_CODE_COUNT; i++) {
            String c = base32(randomBytes(5)).toLowerCase();
            String pretty = c.substring(0, 4) + "-" + c.substring(4, 8);
            plain.add(pretty);
            hashed.add(passwordEncoder.encode(pretty));
        }
        user.setTotpEnabled(true);
        user.setTotpRecoveryCodes(String.join(",", hashed));
        userRepository.save(user);
        return plain;
    }

    /** Tắt 2FA: cần mật khẩu và một mã (TOTP hoặc mã dự phòng). */
    @Transactional
    public void disable(User user, String password, String code) {
        if (!user.isTotpEnabled()) return;
        if (password == null || !passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new IllegalArgumentException("Mật khẩu không đúng.");
        }
        requireCode(user, code);
        user.setTotpEnabled(false);
        user.setTotpSecret(null);
        user.setTotpLastStep(null);
        user.setTotpRecoveryCodes(null);
        userRepository.save(user);
    }

    /** Mã 2FA bắt buộc đúng (đăng nhập, tắt 2FA); sai 5 lần thì khoá 15 phút. */
    @Transactional
    public void requireCode(User user, String code) {
        throttled(user, () -> verify(user, code));
    }

    /** Mã 6 số chỉ có 1 triệu khả năng: không giới hạn số lần sai là dò ra được. */
    private void throttled(User user, java.util.function.BooleanSupplier check) {
        String key = "mfa-fail:" + user.getId();
        int failures = store.get(key).map(Integer::parseInt).orElse(0);
        if (failures >= MAX_FAILURES) {
            throw new IllegalStateException("Nhập sai mã xác thực quá nhiều lần. Vui lòng thử lại sau " + LOCKOUT.toMinutes() + " phút.");
        }
        if (!check.getAsBoolean()) {
            store.put(key, String.valueOf(failures + 1), LOCKOUT);
            throw new IllegalArgumentException("Mã xác thực không đúng.");
        }
        store.delete(key);
    }

    /** Mã 6 số từ ứng dụng, hoặc một mã dự phòng (dùng xong là mất). */
    @Transactional
    public boolean verify(User user, String code) {
        if (!user.isTotpEnabled() || code == null) return false;
        String c = code.trim();
        if (c.matches("\\d{6}")) return checkTotp(user, c);
        String remaining = user.getTotpRecoveryCodes();
        if (remaining == null || remaining.isBlank()) return false;
        List<String> hashes = new ArrayList<>(Arrays.asList(remaining.split(",")));
        for (String hash : hashes) {
            if (passwordEncoder.matches(c.toLowerCase(), hash)) {
                hashes.remove(hash);
                user.setTotpRecoveryCodes(String.join(",", hashes));
                userRepository.save(user);
                return true;
            }
        }
        return false;
    }

    public int remainingRecoveryCodes(User user) {
        String codes = user.getTotpRecoveryCodes();
        return codes == null || codes.isBlank() ? 0 : codes.split(",").length;
    }

    private boolean checkTotp(User user, String code) {
        if (code == null || !code.trim().matches("\\d{6}") || user.getTotpSecret() == null) return false;
        byte[] key = base32Decode(decrypt(user.getTotpSecret()));
        long step = clock.getAsLong() / 30_000L;
        for (long s = step - 1; s <= step + 1; s++) {
            // Mỗi mã chỉ dùng được một lần (kẻ nhìn trộm mã không dùng lại được trong 90 giây).
            if (user.getTotpLastStep() != null && s <= user.getTotpLastStep()) continue;
            if (MessageDigest.isEqual(hotp(key, s).getBytes(StandardCharsets.UTF_8), code.trim().getBytes(StandardCharsets.UTF_8))) {
                user.setTotpLastStep(s);
                userRepository.save(user);
                return true;
            }
        }
        return false;
    }

    static String hotp(byte[] key, long counter) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            byte[] h = mac.doFinal(ByteBuffer.allocate(8).putLong(counter).array());
            int o = h[h.length - 1] & 0x0f;
            int bin = ((h[o] & 0x7f) << 24) | ((h[o + 1] & 0xff) << 16) | ((h[o + 2] & 0xff) << 8) | (h[o + 3] & 0xff);
            return String.format("%06d", bin % 1_000_000);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    private String encrypt(String plain) {
        try {
            byte[] iv = randomBytes(12);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, encryptionKey, new GCMParameterSpec(128, iv));
            byte[] ct = cipher.doFinal(plain.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(ByteBuffer.allocate(iv.length + ct.length).put(iv).put(ct).array());
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    private String decrypt(String stored) {
        try {
            byte[] all = Base64.getDecoder().decode(stored);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, encryptionKey, new GCMParameterSpec(128, all, 0, 12));
            return new String(cipher.doFinal(all, 12, all.length - 12), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            throw new IllegalStateException("Không giải mã được bí mật 2FA (khoá mã hoá đã đổi?)", e);
        }
    }

    static String base32(byte[] data) {
        StringBuilder sb = new StringBuilder();
        int buffer = 0, bits = 0;
        for (byte b : data) {
            buffer = (buffer << 8) | (b & 0xff);
            bits += 8;
            while (bits >= 5) {
                sb.append(BASE32[(buffer >> (bits - 5)) & 31]);
                bits -= 5;
            }
        }
        if (bits > 0) sb.append(BASE32[(buffer << (5 - bits)) & 31]);
        return sb.toString();
    }

    static byte[] base32Decode(String s) {
        ByteBuffer out = ByteBuffer.allocate(s.length() * 5 / 8);
        int buffer = 0, bits = 0;
        for (char c : s.toUpperCase().toCharArray()) {
            int v = c >= 'A' && c <= 'Z' ? c - 'A' : c >= '2' && c <= '7' ? c - '2' + 26 : -1;
            if (v < 0) continue;
            buffer = (buffer << 5) | v;
            bits += 5;
            if (bits >= 8) {
                out.put((byte) (buffer >> (bits - 8)));
                bits -= 8;
            }
        }
        return Arrays.copyOf(out.array(), out.position());
    }

    private static byte[] randomBytes(int n) {
        byte[] b = new byte[n];
        RANDOM.nextBytes(b);
        return b;
    }

    private static byte[] sha256(String s) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
