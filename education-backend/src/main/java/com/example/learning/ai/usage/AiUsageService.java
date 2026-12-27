package com.example.learning.ai.usage;

import com.example.learning.ai.config.AiProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.UUID;

/** Ghi nhận token thật của mỗi lần gọi OpenAI, tính chi phí và kiểm tra trần ngân sách tháng. */
@Slf4j
@Service
@RequiredArgsConstructor
public class AiUsageService {

    private static final ZoneId BILLING_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final AiUsageLogRepository repository;
    private final AiProperties properties;
    Clock clock = Clock.systemUTC();

    /** Ghi một lượt chat, tính chi phí theo giá của đúng model đã trả lời. */
    public double recordChat(UUID userId, AiProperties.Provider c, String model, int promptTokens, int completionTokens) {
        double cost = promptTokens / 1_000_000.0 * c.getInputPricePerMillion()
                + completionTokens / 1_000_000.0 * c.getOutputPricePerMillion();
        save(userId, "CHAT", model, promptTokens, completionTokens, cost);
        return cost;
    }

    public double recordEmbedding(UUID userId, AiProperties.Provider c, String model, int tokens) {
        double cost = tokens / 1_000_000.0 * c.getEmbeddingPricePerMillion();
        save(userId, "EMBEDDING", model, tokens, 0, cost);
        return cost;
    }

    public double recordOcr(UUID userId, AiProperties.Provider c, String model, int promptTokens, int completionTokens) {
        double cost = promptTokens / 1_000_000.0 * c.getOcrInputPricePerMillion()
                + completionTokens / 1_000_000.0 * c.getOcrOutputPricePerMillion();
        save(userId, "OCR", model, promptTokens, completionTokens, cost);
        return cost;
    }

    public double currentMonthCostUsd() {
        ZonedDateTime startOfMonth = ZonedDateTime.now(clock.withZone(BILLING_ZONE))
                .withDayOfMonth(1).toLocalDate().atStartOfDay(BILLING_ZONE);
        return repository.sumCostSince(startOfMonth.toInstant());
    }

    /** true nếu đã chạm trần ngân sách tháng (trần = 0 nghĩa là không giới hạn). */
    public boolean isBudgetExhausted() {
        double budget = properties.getMonthlyBudgetUsd();
        return budget > 0 && currentMonthCostUsd() >= budget;
    }

    private void save(UUID userId, String kind, String model, int in, int out, double cost) {
        try {
            repository.save(AiUsageLog.builder()
                    .userId(userId).kind(kind).model(model == null ? "unknown" : model)
                    .promptTokens(in).completionTokens(out).costUsd(cost)
                    .build());
        } catch (Exception e) {
            // Không làm hỏng câu trả lời của học sinh chỉ vì không ghi được nhật ký chi phí
            log.error("[AI_USAGE] Không ghi được nhật ký sử dụng OpenAI: {}", e.getMessage());
        }
    }
}
