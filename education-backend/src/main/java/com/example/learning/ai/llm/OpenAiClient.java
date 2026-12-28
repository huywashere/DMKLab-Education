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
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Gọi OpenAI REST API: Chat Completions (trả lời) và Embeddings (vector hóa tài liệu).
 * Khóa API chỉ nằm ở backend. Lỗi 429/5xx/mạng được thử lại một lần.
 */
@Slf4j
@Component
public class OpenAiClient {

    /** imageDataUrl: ảnh kèm tin của học sinh (data:image/...;base64,...), chỉ gửi cho model đọc được ảnh. */
    public record Message(String role, String content, String imageDataUrl) {
        public Message(String role, String content) { this(role, content, null); }
        public static Message system(String c) { return new Message("system", c); }
        public static Message user(String c) { return new Message("user", c); }
        public static Message userWithImage(String c, String imageDataUrl) { return new Message("user", c, imageDataUrl); }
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
    private static final int OCR_TIMEOUT_SECONDS = 300;
    /** Đủ cho ~40 trang sách (≈1000 token/trang); Gemini 2.5 Flash-Lite cho tối đa 65 536 token ra. */
    private static final int OCR_MAX_TOKENS = 60_000;
    static final String OCR_PROMPT = "Chép lại nguyên văn toàn bộ chữ trong tài liệu PDF này, theo đúng thứ tự đọc từng trang. "
            + "Giữ nguyên ngôn ngữ gốc và dấu tiếng Việt. Công thức viết dạng văn bản (vd x^2 + 1). Bảng viết thành từng dòng. "
            + "Bỏ qua hình minh hoạ không có chữ. Chỉ trả về nội dung đã chép, không thêm lời giải thích.";

    private final AiProperties properties;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    /** OCR một tệp PDF mất tới vài phút: client riêng với thời gian chờ dài, không làm chậm việc trả lời học sinh. */
    private final RestClient ocrClient;
    /** Lỗi tới sau chừng này thì không thử lại (test đặt 0). */
    long slowFailureNanos = Duration.ofSeconds(5).toNanos();

    @org.springframework.beans.factory.annotation.Autowired
    public OpenAiClient(AiProperties properties, ObjectMapper objectMapper, RestClient.Builder builder) {
        this(properties, objectMapper,
                builder.clone().requestFactory(timeoutFactory(properties.getOpenai().getTimeoutSeconds())).build(),
                builder.clone().requestFactory(timeoutFactory(OCR_TIMEOUT_SECONDS)).build());
    }

    /** Dùng trong test để gắn RestClient giả lập. */
    OpenAiClient(AiProperties properties, ObjectMapper objectMapper, RestClient restClient) {
        this(properties, objectMapper, restClient, restClient);
    }

    private OpenAiClient(AiProperties properties, ObjectMapper objectMapper, RestClient restClient, RestClient ocrClient) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.restClient = restClient;
        this.ocrClient = ocrClient;
    }

    private static SimpleClientHttpRequestFactory timeoutFactory(int seconds) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(Math.max(5, seconds)));
        return factory;
    }

    public boolean isConfigured() {
        return properties.getOpenai().isConfigured();
    }

    public ChatResult chat(List<Message> messages, boolean jsonMode) {
        return chat(properties.getOpenai(), messages, jsonMode);
    }

    /** Gọi một model bất kỳ có endpoint /chat/completions chuẩn OpenAI (OpenAI, Gemini, Groq...). */
    public ChatResult chat(AiProperties.Provider provider, List<Message> messages, boolean jsonMode) {
        return toChatResult(post(provider, "/chat/completions", chatBody(provider, messages, jsonMode), restClient), provider.getModel());
    }

    /**
     * Như {@link #chat} nhưng nhận câu trả lời dần (stream SSE của API chuẩn OpenAI): mỗi đoạn chữ mới được đưa cho onContent
     * ngay khi tới. Không thử lại: lỗi thì để AiService chuyển sang model khác.
     */
    public ChatResult chatStream(AiProperties.Provider provider, List<Message> messages, boolean jsonMode,
                                 java.util.function.Consumer<String> onContent) {
        if (!provider.isConfigured()) {
            throw new LlmException("Chưa cấu hình khoá API cho model " + provider.getModel(), null);
        }
        Map<String, Object> body = chatBody(provider, messages, jsonMode);
        body.put("stream", true);
        body.put("stream_options", Map.of("include_usage", true));
        String url = provider.getBaseUrl().replaceAll("/+$", "") + "/chat/completions";
        try {
            return restClient.post()
                    .uri(url)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.TEXT_EVENT_STREAM)
                    .header("Authorization", "Bearer " + provider.getApiKey().trim())
                    .body(body)
                    .exchange((req, res) -> {
                        HttpStatusCode status = res.getStatusCode();
                        if (status.isError()) {
                            log.warn("[OPENAI] /chat/completions (stream) trả về HTTP {}", status.value());
                            throw new LlmException("OpenAI trả về HTTP " + status.value(), new RestClientResponseException(
                                    "HTTP " + status.value(), status, res.getStatusText(), res.getHeaders(), null, null));
                        }
                        return readStream(res.getBody(), provider.getModel(), messages, onContent);
                    }, true);
        } catch (LlmException e) {
            throw e;
        } catch (RuntimeException e) {
            log.warn("[OPENAI] Lỗi khi nhận stream: {}", e.getMessage());
            throw new LlmException("Không nhận được câu trả lời dạng stream", e);
        }
    }

    /** Đọc các dòng "data: {...}" của stream; gom nội dung và số token (một số nhà cung cấp không gửi thì ước lượng). */
    ChatResult readStream(java.io.InputStream in, String model, List<Message> messages,
                          java.util.function.Consumer<String> onContent) throws java.io.IOException {
        StringBuilder content = new StringBuilder();
        int promptTokens = 0;
        int completionTokens = 0;
        String usedModel = model;
        java.io.BufferedReader reader = new java.io.BufferedReader(
                new java.io.InputStreamReader(in, java.nio.charset.StandardCharsets.UTF_8));
        String line;
        while ((line = reader.readLine()) != null) {
            if (!line.startsWith("data:")) continue;
            String data = line.substring(5).trim();
            if (data.equals("[DONE]")) break;
            if (data.isEmpty()) continue;
            JsonNode json = objectMapper.readTree(data);
            if (json.has("error")) throw new LlmException(model + " báo lỗi khi đang trả lời", null);
            String piece = json.path("choices").path(0).path("delta").path("content").asText("");
            if (!piece.isEmpty()) {
                content.append(piece);
                onContent.accept(piece);
            }
            // Groq gửi usage ở x_groq.usage, các nhà cung cấp khác ở usage (đoạn cuối).
            JsonNode usage = json.path("usage").isObject() ? json.path("usage") : json.path("x_groq").path("usage");
            if (usage.isObject()) {
                promptTokens = usage.path("prompt_tokens").asInt(promptTokens);
                completionTokens = usage.path("completion_tokens").asInt(completionTokens);
            }
            usedModel = json.path("model").asText(usedModel);
        }
        if (content.isEmpty()) throw new LlmException(model + " trả về nội dung rỗng", null);
        // Thiếu usage: ước lượng ~4 ký tự/token để trần chi phí vẫn tính được.
        if (promptTokens == 0) promptTokens = messages.stream().mapToInt(m -> m.content().length()).sum() / 4;
        if (completionTokens == 0) completionTokens = content.length() / 4;
        return new ChatResult(content.toString(), promptTokens, completionTokens, usedModel);
    }

    private Map<String, Object> chatBody(AiProperties.Provider provider, List<Message> messages, boolean jsonMode) {
        AiProperties.OpenAi defaults = properties.getOpenai();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", provider.getModel());
        body.put("messages", mergeSystemMessages(messages).stream().map(OpenAiClient::toWire).toList());
        body.put("temperature", defaults.getTemperature());
        body.put("max_tokens", provider.getMaxTokens() > 0 ? provider.getMaxTokens() : defaults.getMaxTokensPerRequest());
        if (provider.getReasoningEffort() != null && !provider.getReasoningEffort().isBlank()) {
            body.put("reasoning_effort", provider.getReasoningEffort().trim());
        }
        if (jsonMode) {
            body.put("response_format", Map.of("type", "json_object"));
        }
        return body;
    }

    /**
     * Đọc chữ trong PDF (vd sách scan không có lớp chữ) bằng ocr-model của nhà cung cấp.
     * PDF gửi dạng data URL như ảnh: endpoint chuẩn OpenAI của Gemini nhận được (đã thử thật).
     * Trang dài vượt OCR_MAX_TOKENS thì nhận phần đã chép được.
     */
    public ChatResult readPdf(AiProperties.Provider provider, byte[] pdf) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", provider.getOcrModel());
        body.put("messages", List.of(toWire(Message.userWithImage(OCR_PROMPT,
                "data:application/pdf;base64," + java.util.Base64.getEncoder().encodeToString(pdf)))));
        body.put("temperature", 0);
        body.put("max_tokens", OCR_MAX_TOKENS);
        return toChatResult(post(provider, "/chat/completions", body, ocrClient), provider.getOcrModel());
    }

    private static ChatResult toChatResult(JsonNode json, String model) {
        JsonNode choice = json.path("choices").path(0);
        String content = choice.path("message").path("content").asText("");
        if (content.isBlank()) {
            throw new LlmException(model + " trả về nội dung rỗng (finish_reason=" + choice.path("finish_reason").asText() + ")", null);
        }
        JsonNode usage = json.path("usage");
        return new ChatResult(content,
                usage.path("prompt_tokens").asInt(0),
                usage.path("completion_tokens").asInt(0),
                json.path("model").asText(model));
    }

    /**
     * Gemini (API chuẩn OpenAI) chỉ giữ tin system cuối cùng, làm mất quy tắc gia sư ở tin đầu.
     * Gộp mọi tin system thành một tin đứng đầu; thứ tự các tin còn lại giữ nguyên.
     */
    static List<Message> mergeSystemMessages(List<Message> messages) {
        StringBuilder system = new StringBuilder();
        List<Message> rest = new ArrayList<>(messages.size());
        for (Message m : messages) {
            if ("system".equals(m.role())) {
                if (!system.isEmpty()) system.append("\n\n");
                system.append(m.content());
            } else {
                rest.add(m);
            }
        }
        if (system.isEmpty()) return messages;
        rest.add(0, Message.system(system.toString()));
        return rest;
    }

    /** Tin có ảnh gửi theo dạng nhiều phần (chữ + image_url) của API chuẩn OpenAI; tin thường giữ dạng chuỗi. */
    private static Map<String, Object> toWire(Message m) {
        if (m.imageDataUrl() == null) return Map.of("role", m.role(), "content", m.content());
        return Map.of("role", m.role(), "content", List.of(
                Map.of("type", "text", "text", m.content()),
                Map.of("type", "image_url", "image_url", Map.of("url", m.imageDataUrl()))));
    }

    public EmbeddingResult embed(List<String> inputs) {
        return embed(properties.getOpenai(), inputs);
    }

    /** Vector hoá bằng endpoint /embeddings chuẩn OpenAI của nhà cung cấp (OpenAI, Gemini...). */
    public EmbeddingResult embed(AiProperties.Provider cfg, List<String> inputs) {
        List<float[]> vectors = new ArrayList<>(inputs.size());
        int tokens = 0;
        for (int start = 0; start < inputs.size(); start += EMBEDDING_BATCH) {
            List<String> batch = inputs.subList(start, Math.min(inputs.size(), start + EMBEDDING_BATCH));
            Map<String, Object> body = new HashMap<>(Map.of("model", cfg.getEmbeddingModel(), "input", batch));
            if (cfg.getEmbeddingDimensions() > 0) body.put("dimensions", cfg.getEmbeddingDimensions());
            JsonNode json = post(cfg, "/embeddings", body, restClient);
            float[][] ordered = new float[batch.size()][];
            int pos = 0;
            for (JsonNode item : json.path("data")) {
                // Phòng khi nhà cung cấp không trả "index": dùng thứ tự trong mảng.
                int index = item.has("index") ? item.path("index").asInt() : pos;
                pos++;
                JsonNode emb = item.path("embedding");
                float[] v = new float[emb.size()];
                for (int i = 0; i < v.length; i++) v[i] = (float) emb.get(i).asDouble();
                if (index >= 0 && index < ordered.length) ordered[index] = v;
            }
            for (float[] v : ordered) {
                if (v == null) throw new LlmException("OpenAI thiếu vector embedding trong phản hồi", null);
                vectors.add(v);
            }
            int used = json.path("usage").path("prompt_tokens").asInt(0);
            // Gemini không trả usage cho embeddings: ước lượng ~4 ký tự/token để trần chi phí vẫn tính được.
            tokens += used > 0 ? used : batch.stream().mapToInt(String::length).sum() / 4;
        }
        return new EmbeddingResult(vectors, tokens, cfg.embeddingTag());
    }

    private JsonNode post(AiProperties.Provider provider, String path, Object body, RestClient client) {
        if (!provider.isConfigured()) {
            throw new LlmException("Chưa cấu hình khoá API cho model " + provider.getModel(), null);
        }
        String url = provider.getBaseUrl().replaceAll("/+$", "") + path;
        RuntimeException last = null;
        for (int attempt = 1; attempt <= 2; attempt++) {
            long attemptStart = System.nanoTime();
            try {
                String raw = client.post()
                        .uri(url)
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("Authorization", "Bearer " + provider.getApiKey().trim())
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
                // Lỗi tới sau khi đã chờ lâu (vd 503 sau 27 giây): thử lại sẽ chờ thêm chừng ấy, để model khác trả lời.
                if (System.nanoTime() - attemptStart >= slowFailureNanos) break;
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
