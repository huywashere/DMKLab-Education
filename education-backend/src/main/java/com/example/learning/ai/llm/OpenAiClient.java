package com.example.learning.ai.llm;

import com.example.learning.ai.config.AiProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Gọi OpenAI REST API: Chat Completions (trả lời) và Embeddings (vector hóa tài liệu).
 * Khóa API chỉ nằm ở backend. Lỗi 429/5xx/mạng được thử lại một lần.
 */
@Slf4j
@Component
public class OpenAiClient {

    public record Message(String role, String content) {
        public static Message system(String c) { return new Message("system", c); }
        public static Message user(String c) { return new Message("user", c); }
        public static Message assistant(String c) { return new Message("assistant", c); }
    }

    public record ChatResult(String content, int promptTokens, int completionTokens, String model) {
    }

    public record EmbeddingResult(List<float[]> vectors, int promptTokens, String model) {
    }

    public static class LlmException extends RuntimeException {
        public LlmException(String message, Throwable cause) {
            super(message, cause);
        }
    }

    private static final int EMBEDDING_BATCH = 64;

    private final AiProperties properties;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;

    @org.springframework.beans.factory.annotation.Autowired
    public OpenAiClient(AiProperties properties, ObjectMapper objectMapper, RestClient.Builder builder) {
        this(properties, objectMapper, builder.requestFactory(timeoutFactory(properties)).build());
    }

    /** Dùng trong test để gắn RestClient giả lập. */
    OpenAiClient(AiProperties properties, ObjectMapper objectMapper, RestClient restClient) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.restClient = restClient;
    }

    private static SimpleClientHttpRequestFactory timeoutFactory(AiProperties properties) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(Math.max(5, properties.getOpenai().getTimeoutSeconds())));
        return factory;
    }

    public boolean isConfigured() {
        return properties.getOpenai().isConfigured();
    }

    public ChatResult chat(List<Message> messages, boolean jsonMode) {
        AiProperties.OpenAi cfg = properties.getOpenai();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", cfg.getModel());
        body.put("messages", messages);
        body.put("temperature", cfg.getTemperature());
        body.put("max_tokens", cfg.getMaxTokensPerRequest());
        if (jsonMode) {
            body.put("response_format", Map.of("type", "json_object"));
        }
        JsonNode json = post("/chat/completions", body);
        JsonNode choice = json.path("choices").path(0);
        String content = choice.path("message").path("content").asText("");
        if (content.isBlank()) {
            throw new LlmException("OpenAI trả về nội dung rỗng (finish_reason=" + choice.path("finish_reason").asText() + ")", null);
        }
        JsonNode usage = json.path("usage");
        return new ChatResult(content,
                usage.path("prompt_tokens").asInt(0),
                usage.path("completion_tokens").asInt(0),
                json.path("model").asText(cfg.getModel()));
    }

    public EmbeddingResult embed(List<String> inputs) {
        AiProperties.OpenAi cfg = properties.getOpenai();
        List<float[]> vectors = new ArrayList<>(inputs.size());
        int tokens = 0;
        for (int start = 0; start < inputs.size(); start += EMBEDDING_BATCH) {
            List<String> batch = inputs.subList(start, Math.min(inputs.size(), start + EMBEDDING_BATCH));
            JsonNode json = post("/embeddings", Map.of("model", cfg.getEmbeddingModel(), "input", batch));
            float[][] ordered = new float[batch.size()][];
            for (JsonNode item : json.path("data")) {
                int index = item.path("index").asInt();
                JsonNode emb = item.path("embedding");
                float[] v = new float[emb.size()];
                for (int i = 0; i < v.length; i++) v[i] = (float) emb.get(i).asDouble();
                if (index >= 0 && index < ordered.length) ordered[index] = v;
            }
            for (float[] v : ordered) {
                if (v == null) throw new LlmException("OpenAI thiếu vector embedding trong phản hồi", null);
                vectors.add(v);
            }
            tokens += json.path("usage").path("prompt_tokens").asInt(0);
        }
        return new EmbeddingResult(vectors, tokens, cfg.getEmbeddingModel());
    }

    private JsonNode post(String path, Object body) {
        if (!isConfigured()) {
            throw new LlmException("Chưa cấu hình OPENAI_API_KEY", null);
        }
        String url = properties.getOpenai().getBaseUrl().replaceAll("/+$", "") + path;
        RuntimeException last = null;
        for (int attempt = 1; attempt <= 2; attempt++) {
            try {
                String raw = restClient.post()
                        .uri(url)
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("Authorization", "Bearer " + properties.getOpenai().getApiKey().trim())
                        .body(body)
                        .retrieve()
                        .body(String.class);
                return objectMapper.readTree(raw == null ? "{}" : raw);
            } catch (RestClientResponseException e) {
                HttpStatusCode status = e.getStatusCode();
                // Không ghi nội dung phản hồi đầy đủ vào log để tránh lộ dữ liệu; chỉ mã lỗi.
                log.warn("[OPENAI] {} trả về HTTP {} (lần {})", path, status.value(), attempt);
                last = new LlmException("OpenAI trả về HTTP " + status.value(), e);
                if (!(status.value() == 429 || status.is5xxServerError())) break;
            } catch (RestClientException e) {
                log.warn("[OPENAI] Lỗi kết nối {} (lần {}): {}", path, attempt, e.getMessage());
                last = new LlmException("Không kết nối được OpenAI", e);
            } catch (Exception e) {
                last = new LlmException("Không đọc được phản hồi OpenAI", e);
                break;
            }
            if (attempt == 1) {
                try {
                    Thread.sleep(800);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    break;
                }
            }
        }
        throw last != null ? (last instanceof LlmException le ? le : new LlmException(last.getMessage(), last))
                : new LlmException("Lỗi OpenAI không xác định", null);
    }
}
