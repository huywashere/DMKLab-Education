package com.example.learning.ai.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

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

    /** Model chat khác gọi qua API chuẩn OpenAI (Gemini, Groq, DeepSeek...). Khoá map là tên dùng trong tiers. */
    private Map<String, Provider> providers = new LinkedHashMap<>();

    /** Thứ tự thử model của từng tầng; "openai" là model ở app.ai.openai. */
    private Tiers tiers = new Tiers();

    /** Bộ lọc câu lệnh lừa gia sư (Llama Prompt Guard 2) chạy trước khi gửi câu hỏi cho model. */
    private Guard guard = new Guard();

    @Data
    public static class Guard {
        private boolean enabled = true;
        /** Tên trong app.ai.providers có khoá dùng để gọi (Groq có sẵn model này). */
        private String provider = "groq";
        private String model = "meta-llama/llama-prompt-guard-2-86m";
        /** Điểm từ ngưỡng này trở lên thì chặn. Câu hỏi bài thường dưới 0.01, câu bẻ khoá trên 0.99 (đã thử). */
        private double threshold = 0.9;
    }

    /** Trần chi phí AI mỗi tháng (USD, cộng mọi model). Vượt trần thì chuyển sang bộ máy dự phòng. 0 = không giới hạn. */
    private double monthlyBudgetUsd = 50.0;

    /** Số tin nhắn gần nhất của phiên gửi kèm làm ngữ cảnh hội thoại. */
    private int historyMessages = 10;

    /** Một model chat gọi qua endpoint /chat/completions chuẩn OpenAI. */
    @Data
    public static class Provider {
        private String apiKey;
        private String baseUrl;
        private String model;
        /** 0 = dùng app.ai.openai.max-tokens-per-request. */
        private int maxTokens;
        /** Chỉ gửi khi đặt (vd Gemini 2.5: "low" để giới hạn token suy nghĩ). */
        private String reasoningEffort;
        private double inputPricePerMillion;
        private double outputPricePerMillion;
        /** Model đọc được ảnh (học sinh chụp đề bài). Câu hỏi kèm ảnh chỉ gửi cho các model này. */
        private boolean vision;
        /** Model tạo vector cho kho tài liệu (tìm theo nghĩa). Trống = nhà cung cấp này không dùng cho embedding. */
        private String embeddingModel;
        private double embeddingPricePerMillion;
        /** Số chiều vector xin từ model (0 = mặc định của model). Cột pgvector dùng 768. */
        private int embeddingDimensions;
        /** Model đọc chữ trong PDF scan (OCR) cho kho tài liệu. Trống = nhà cung cấp này không dùng để OCR. */
        private String ocrModel;
        private double ocrInputPricePerMillion;
        private double ocrOutputPricePerMillion;

        /** Tên lưu kèm mỗi vector: đổi model hoặc số chiều thì các đoạn cũ tự được vector hoá lại. */
        public String embeddingTag() {
            return embeddingDimensions > 0 ? embeddingModel + "@" + embeddingDimensions : embeddingModel;
        }

        public boolean isConfigured() {
            return apiKey != null && !apiKey.isBlank() && !"mock-key".equalsIgnoreCase(apiKey.trim())
                    && baseUrl != null && !baseUrl.isBlank() && model != null && !model.isBlank();
        }
    }

    @Data
    @lombok.EqualsAndHashCode(callSuper = true)
    public static class OpenAi extends Provider {
        private int maxTokensPerRequest = 800;
        private double temperature = 0.4;
        private int timeoutSeconds = 30;
        private int studentDailyQuota = 30;

        public OpenAi() {
            setBaseUrl("https://api.openai.com/v1");
            setModel("gpt-4o-mini");
            setInputPricePerMillion(0.15);
            setOutputPricePerMillion(0.60);
            setVision(true);
            setEmbeddingModel("text-embedding-3-small");
            setEmbeddingPricePerMillion(0.02);
            setEmbeddingDimensions(768);
        }
    }

    /**
     * Nhà cung cấp tạo vector cho kho tài liệu: OpenAI nếu có khoá, nếu không thì model đầu tiên (theo thứ tự khai báo)
     * có khoá và có embedding-model. null = chưa có, kho tài liệu chỉ tìm theo từ khoá.
     */
    public NamedProvider embedder() {
        return available().stream()
                .filter(n -> n.provider().getEmbeddingModel() != null && !n.provider().getEmbeddingModel().isBlank())
                .findFirst().orElse(null);
    }

    /** Nhà cung cấp đầu tiên có khoá và có ocr-model (vd Gemini). null = PDF scan bị bỏ qua như trước. */
    public NamedProvider ocrReader() {
        return available().stream()
                .filter(n -> n.provider().getOcrModel() != null && !n.provider().getOcrModel().isBlank())
                .findFirst().orElse(null);
    }

    /** Câu dễ (chào hỏi, gợi ý ngắn) đi tầng easy; câu khó (giải toán, chấm bài làm) đi tầng hard. */
    @Data
    public static class Tiers {
        private List<String> easy = new ArrayList<>(List.of("openai"));
        private List<String> hard = new ArrayList<>(List.of("openai"));
    }

    public record NamedProvider(String name, Provider provider) {
    }

    /** Mọi model đã có khoá (để học sinh chọn). */
    public List<NamedProvider> available() {
        List<NamedProvider> out = new ArrayList<>();
        if (openai.isConfigured()) out.add(new NamedProvider("openai", openai));
        providers.forEach((name, p) -> {
            if (p.isConfigured()) out.add(new NamedProvider(name.toLowerCase(java.util.Locale.ROOT), p));
        });
        return out;
    }

    /**
     * Thứ tự thử cho một câu hỏi: model học sinh chọn (nếu có khoá) đứng đầu, sau đó là các model còn lại của tầng.
     * Câu hỏi kèm ảnh bỏ các model không đọc được ảnh.
     */
    public List<NamedProvider> chain(boolean hard, String preferred, boolean needVision) {
        List<NamedProvider> out = chain(hard);
        available().stream().filter(n -> n.name().equals(preferred)).findFirst().ifPresent(p -> {
            out.removeIf(n -> n.name().equals(p.name()));
            out.add(0, p);
        });
        if (needVision) out.removeIf(n -> !n.provider().isVision());
        return out;
    }

    /** Các model của một tầng theo thứ tự thử; bỏ tên trùng, tên không có hoặc model chưa có khoá. */
    public List<NamedProvider> chain(boolean hard) {
        List<NamedProvider> out = new ArrayList<>();
        for (String raw : hard ? tiers.getHard() : tiers.getEasy()) {
            String name = raw == null ? "" : raw.trim().toLowerCase(java.util.Locale.ROOT);
            Provider p = "openai".equals(name) ? openai : providers.get(name);
            if (p != null && p.isConfigured() && out.stream().noneMatch(n -> n.name().equals(name))) {
                out.add(new NamedProvider(name, p));
            }
        }
        return out;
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
