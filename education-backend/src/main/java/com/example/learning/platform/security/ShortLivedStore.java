package com.example.learning.platform.security;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Giá trị ngắn hạn có TTL (khoá đăng nhập, mã OTP, mã xác minh): lưu trên Redis để còn sau khi khởi động lại
 * và dùng chung giữa nhiều máy chủ; Redis lỗi hoặc không cấu hình thì lưu trong bộ nhớ (như JwtBlacklistService).
 */
@Slf4j
@Component
public class ShortLivedStore {

    private static final String PREFIX = "dmk:auth:";

    @Autowired(required = false)
    private StringRedisTemplate redis;

    private record Entry(String value, long expiresAtMs) {}
    private final Map<String, Entry> memory = new ConcurrentHashMap<>();

    public Optional<String> get(String key) {
        if (redis != null) {
            try {
                return Optional.ofNullable(redis.opsForValue().get(PREFIX + key));
            } catch (RuntimeException e) {
                log.debug("[STORE] Redis không phản hồi, dùng bộ nhớ: {}", e.getMessage());
            }
        }
        Entry entry = memory.get(key);
        if (entry == null) return Optional.empty();
        if (System.currentTimeMillis() >= entry.expiresAtMs()) {
            memory.remove(key, entry);
            return Optional.empty();
        }
        return Optional.of(entry.value());
    }

    public void put(String key, String value, Duration ttl) {
        if (redis != null) {
            try {
                redis.opsForValue().set(PREFIX + key, value, ttl);
                return;
            } catch (RuntimeException e) {
                log.debug("[STORE] Redis không phản hồi, dùng bộ nhớ: {}", e.getMessage());
            }
        }
        long now = System.currentTimeMillis();
        if (memory.size() > 20_000) memory.values().removeIf(en -> now >= en.expiresAtMs());
        memory.put(key, new Entry(value, now + ttl.toMillis()));
    }

    public void delete(String key) {
        if (redis != null) {
            try {
                redis.delete(PREFIX + key);
            } catch (RuntimeException e) {
                log.debug("[STORE] Redis không phản hồi: {}", e.getMessage());
            }
        }
        memory.remove(key);
    }
}
