package com.example.learning.ai.llm;

import com.example.learning.ai.config.AiProperties;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Llama Prompt Guard 2 (qua Groq) chấm xác suất một tin nhắn là câu lệnh lừa/bẻ khoá gia sư (0..1).
 * Model chỉ nhận 512 token nên tin dài được chấm theo từng đoạn chồng lên nhau.
 */
@Slf4j
@Component
public class PromptGuard {

    /** ~600 ký tự tiếng Việt vẫn dưới 512 token (đã thử trên Groq: 1500 ký tự bị từ chối). */
    static final int WINDOW = 600;
    static final int STEP = 500;

    private final AiProperties properties;
    private final RestClient client;

    @Autowired
    public PromptGuard(AiProperties properties, RestClient.Builder builder) {
        this(properties, builder.clone().requestFactory(shortTimeout()).build());
    }

    PromptGuard(AiProperties properties, RestClient client) {
        this.properties = properties;
        this.client = client;
    }

    private static SimpleClientHttpRequestFactory shortTimeout() {
        SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(Duration.ofSeconds(3));
        f.setReadTimeout(Duration.ofSeconds(4));
        return f;
    }

    /**
     * true khi một đoạn bị chấm từ ngưỡng trở lên.
     * Lỗi mạng hay chưa có khoá thì cho qua: gia sư vẫn còn quy tắc trong prompt, không để học sinh bị chặn oan.
     */
    public boolean isAttack(String text) {
        AiProperties.Guard g = properties.getGuard();
        AiProperties.Provider p = properties.getProviders().get(g.getProvider());
        if (!g.isEnabled() || p == null || !p.isConfigured() || text == null || text.isBlank()) return false;
        try {
            for (String part : windows(text.strip())) {
                if (score(p, g.getModel(), part) >= g.getThreshold()) return true;
            }
        } catch (RuntimeException e) {
            log.warn("[GUARD] Không chấm được, cho qua: {}", e.getMessage());
        }
        return false;
    }

    static List<String> windows(String text) {
        List<String> out = new ArrayList<>();
        for (int start = 0; ; start += STEP) {
            out.add(text.substring(start, Math.min(text.length(), start + WINDOW)));
            if (start + WINDOW >= text.length()) return out;
        }
    }

    private double score(AiProperties.Provider p, String model, String part) {
        JsonNode json = client.post()
                .uri(p.getBaseUrl().replaceAll("/+$", "") + "/chat/completions")
                .contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + p.getApiKey().trim())
                .body(Map.of("model", model, "messages", List.of(Map.of("role", "user", "content", part))))
                .retrieve()
                .body(JsonNode.class);
        return Double.parseDouble(json.path("choices").path(0).path("message").path("content").asText().trim());
    }
}
