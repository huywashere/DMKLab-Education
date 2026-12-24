package com.example.learning.ai.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * Cấu hình gia sư AI (app.ai.*). Giá mặc định là giá niêm yết của OpenAI cho gpt-4o-mini và
 * text-embedding-3-small tại thời điểm viết; hãy kiểm tra lại trên trang giá của OpenAI.
 */
@Data
@Configuration
@ConfigurationProperties(prefix = "app.ai")
public class AiProperties {

    private OpenAi openai = new OpenAi();
    private Retrieval retrieval = new Retrieval();

    /** Trần chi phí OpenAI mỗi tháng (USD). Vượt trần thì chuyển sang bộ máy dự phòng. 0 = không giới hạn. */
    private double monthlyBudgetUsd = 50.0;

    /** Số tin nhắn gần nhất của phiên gửi kèm làm ngữ cảnh hội thoại. */
    private int historyMessages = 10;

    @Data
    public static class OpenAi {
        private String apiKey;
        private String baseUrl = "https://api.openai.com/v1";
        private String model = "gpt-4o-mini";
        private String embeddingModel = "text-embedding-3-small";
        private int maxTokensPerRequest = 800;
        private double temperature = 0.4;
        private int timeoutSeconds = 30;
        private int studentDailyQuota = 30;
        private double inputPricePerMillion = 0.15;
        private double outputPricePerMillion = 0.60;
        private double embeddingPricePerMillion = 0.02;

        public boolean isConfigured() {
            return apiKey != null && !apiKey.isBlank() && !"mock-key".equalsIgnoreCase(apiKey.trim());
        }
    }

    @Data
    public static class Retrieval {
        /** Số đoạn tài liệu liên quan nhất đưa vào prompt. */
        private int topK = 5;
        /** Số đoạn tối đa được xét trong một chủ đề cho mỗi câu hỏi. */
        private int maxCandidates = 3000;
        /** Ngưỡng tương đồng cosine tối thiểu để coi một đoạn là liên quan. */
        private double minScore = 0.25;
        /** Độ dài mỗi đoạn khi cắt tài liệu (ký tự). */
        private int chunkSize = 1000;
        private int chunkOverlap = 150;
        /** Giới hạn số ký tự trích từ một tài liệu (chống tài liệu quá lớn). */
        private int maxDocumentChars = 400_000;
    }
}
