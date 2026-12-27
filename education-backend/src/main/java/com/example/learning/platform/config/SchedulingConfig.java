package com.example.learning.platform.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Bật các job @Scheduled dọn bộ nhớ (giới hạn tốc độ, token thu hồi, phiên đăng nhập hết hạn). */
@Configuration
@EnableScheduling
public class SchedulingConfig {
}
