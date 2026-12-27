package com.example.learning.platform.security;

import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Optional;
import java.util.function.LongSupplier;

/**
 * Mã 6 số dùng một lần (đặt lại mật khẩu, xác minh email): hết hạn theo TTL, tối đa 5 lần nhập sai
 * rồi huỷ mã, so sánh thời gian hằng số. Lưu trong ShortLivedStore (Redis hoặc bộ nhớ).
 */
@Component
public class OneTimeCodeService {

    public static final int MAX_ATTEMPTS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final ShortLivedStore store;

    /** Đồng hồ (ms) tách riêng để test được việc hết hạn. */
    public LongSupplier clock = System::currentTimeMillis;

    public OneTimeCodeService(ShortLivedStore store) {
        this.store = store;
    }

    public enum Result { OK, INVALID, TOO_MANY_ATTEMPTS }

    public String issue(String purpose, String subject, Duration ttl) {
        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        store.put(key(purpose, subject), code + "|" + (clock.getAsLong() + ttl.toMillis()) + "|0", ttl);
        return code;
    }

    public Result verify(String purpose, String subject, String code) {
        String key = key(purpose, subject);
        Optional<String> stored = store.get(key);
        if (stored.isEmpty()) return Result.INVALID;
        String[] parts = stored.get().split("\\|");
        long expiresAt = Long.parseLong(parts[1]);
        int failed = Integer.parseInt(parts[2]);
        if (clock.getAsLong() > expiresAt) {
            store.delete(key);
            return Result.INVALID;
        }
        boolean matches = code != null && MessageDigest.isEqual(
                parts[0].getBytes(StandardCharsets.UTF_8), code.trim().getBytes(StandardCharsets.UTF_8));
        if (matches) {
            store.delete(key);
            return Result.OK;
        }
        if (failed + 1 >= MAX_ATTEMPTS) {
            // Chặn dò mã 6 số: sai quá nhiều lần thì huỷ mã, phải yêu cầu mã mới.
            store.delete(key);
            return Result.TOO_MANY_ATTEMPTS;
        }
        long ttlMs = Math.max(1000, expiresAt - clock.getAsLong());
        store.put(key, parts[0] + "|" + expiresAt + "|" + (failed + 1), Duration.ofMillis(ttlMs));
        return Result.INVALID;
    }

    private static String key(String purpose, String subject) {
        return "code:" + purpose + ":" + subject.toLowerCase().trim();
    }
}
