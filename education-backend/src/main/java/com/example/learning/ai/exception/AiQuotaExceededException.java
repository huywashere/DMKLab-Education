package com.example.learning.ai.exception;

import lombok.Getter;

/**
 * Học sinh đã dùng hết hạn mức câu hỏi gia sư AI trong ngày. Được ánh xạ sang HTTP 429.
 */
@Getter
public class AiQuotaExceededException extends RuntimeException {
    private final int dailyQuota;
    private final long retryAfterSeconds;

    public AiQuotaExceededException(int dailyQuota, long retryAfterSeconds) {
        super("Bạn đã dùng hết hạn mức " + dailyQuota
                + " câu hỏi trợ lý AI trong ngày. Hạn mức sẽ tự động đặt lại vào 0 giờ ngày mai!");
        this.dailyQuota = dailyQuota;
        this.retryAfterSeconds = retryAfterSeconds;
    }

    public AiQuotaExceededException(String message, int dailyQuota, long retryAfterSeconds) {
        super(message);
        this.dailyQuota = dailyQuota;
        this.retryAfterSeconds = retryAfterSeconds;
    }
}
