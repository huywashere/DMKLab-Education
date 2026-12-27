package com.example.learning.platform.storage;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;

/**
 * Đọc tài liệu (PDF, .txt, .md) đã có trên Cloudinary để gia sư AI tự nạp vào kho tri thức:
 * cả tệp tải qua mục Media lẫn tệp tải thẳng trên trang Cloudinary. Dùng Admin API (khoá chỉ nằm ở backend).
 */
@Slf4j
@Component
public class CloudinaryDocumentSource {

    /** Một tài liệu trên Cloudinary. ref = "resourceType/publicId" dùng làm mã chống nạp trùng. */
    public record StoredDocument(String ref, String resourceType, String publicId, String format,
                                 String filename, long bytes, String url) {
    }

    private static final int PAGE_SIZE = 500;

    private final StorageProperties properties;
    private final ObjectMapper objectMapper;
    private final RestClient http;
    Clock clock = Clock.systemUTC();

    @org.springframework.beans.factory.annotation.Autowired
    public CloudinaryDocumentSource(StorageProperties properties, ObjectMapper objectMapper, RestClient.Builder builder) {
        this(properties, objectMapper, builder.requestFactory(timeouts()).build());
    }

    CloudinaryDocumentSource(StorageProperties properties, ObjectMapper objectMapper, RestClient http) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.http = http;
    }

    private static SimpleClientHttpRequestFactory timeouts() {
        SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(Duration.ofSeconds(10));
        f.setReadTimeout(Duration.ofSeconds(60));
        return f;
    }

    /** Chỉ chạy khi đang lưu trữ bằng Cloudinary và đã có đủ khoá. */
    public boolean isEnabled() {
        return "cloudinary".equalsIgnoreCase(properties.getProvider()) && properties.getCloudinary().isConfigured();
    }

    /** Liệt kê tài liệu (PDF lưu dạng image; .txt/.md/.docx lưu dạng raw), tối đa maxPages trang mỗi loại. */
    public List<StoredDocument> listDocuments(int maxPages) {
        List<StoredDocument> out = new ArrayList<>();
        for (String resourceType : List.of("image", "raw")) {
            String cursor = null;
            for (int page = 0; page < maxPages; page++) {
                UriComponentsBuilder uri = UriComponentsBuilder
                        .fromHttpUrl(CloudinaryStorageService.API_BASE + cloud() + "/resources/" + resourceType + "/upload")
                        .queryParam("max_results", PAGE_SIZE);
                if (cursor != null) uri.queryParam("next_cursor", cursor);
                JsonNode json = getJson(uri.encode().build().toUri());
                for (JsonNode r : json.path("resources")) {
                    StoredDocument d = toDocument(resourceType, r);
                    if (d != null) out.add(d);
                }
                cursor = json.path("next_cursor").asText(null);
                if (cursor == null || cursor.isBlank()) break;
            }
        }
        return out;
    }

    static StoredDocument toDocument(String resourceType, JsonNode r) {
        String publicId = r.path("public_id").asText("");
        if (publicId.isBlank()) return null;
        String format = r.path("format").asText("").toLowerCase(Locale.ROOT);
        String filename = publicId.substring(publicId.lastIndexOf('/') + 1);
        if ("image".equals(resourceType)) {
            if (!"pdf".equals(format)) return null; // ảnh thường không phải tài liệu
            filename = filename + ".pdf";
        } else {
            // Tệp raw giữ phần mở rộng trong public_id.
            String lower = filename.toLowerCase(Locale.ROOT);
            if (!(lower.endsWith(".txt") || lower.endsWith(".md") || lower.endsWith(".pdf")
                    || lower.endsWith(".docx"))) return null;
            format = "";
        }
        return new StoredDocument(resourceType + "/" + publicId, resourceType, publicId, format, filename,
                r.path("bytes").asLong(0), r.path("secure_url").asText(""));
    }

    /**
     * Tải nội dung tệp. Thử địa chỉ công khai trước; nếu tài khoản chặn phát PDF (lỗi 401/404) thì dùng
     * API tải có chữ ký của Cloudinary.
     */
    public byte[] download(StoredDocument d) {
        if (!d.url().isBlank()) {
            try {
                byte[] body = http.get().uri(d.url()).retrieve().body(byte[].class);
                if (body != null && body.length > 0) return body;
            } catch (RestClientException e) {
                log.info("[KNOWLEDGE_SYNC] Không tải trực tiếp được {}, dùng API tải có chữ ký: {}", d.ref(), e.getMessage());
            }
        }
        StorageProperties.CloudinaryProperties c = properties.getCloudinary();
        Map<String, String> params = new TreeMap<>();
        params.put("public_id", d.publicId());
        if (!d.format().isBlank()) params.put("format", d.format());
        params.put("type", "upload");
        params.put("timestamp", String.valueOf(clock.instant().getEpochSecond()));
        String signature = CloudinaryStorageService.sign(params, c.getApiSecret(), c.getSignatureAlgorithm());
        UriComponentsBuilder uri = UriComponentsBuilder
                .fromHttpUrl(CloudinaryStorageService.API_BASE + cloud() + "/" + d.resourceType() + "/download");
        params.forEach(uri::queryParam);
        uri.queryParam("api_key", c.getApiKey()).queryParam("signature", signature);
        return http.get().uri(uri.encode().build().toUri()).retrieve().body(byte[].class);
    }

    private JsonNode getJson(java.net.URI url) {
        StorageProperties.CloudinaryProperties c = properties.getCloudinary();
        String basic = Base64.getEncoder().encodeToString((c.getApiKey() + ":" + c.getApiSecret()).getBytes(StandardCharsets.UTF_8));
        String raw = http.get().uri(url).header("Authorization", "Basic " + basic).retrieve().body(String.class);
        try {
            return objectMapper.readTree(raw == null ? "{}" : raw);
        } catch (Exception e) {
            throw new IllegalStateException("Không đọc được danh sách tệp từ Cloudinary", e);
        }
    }

    private String cloud() {
        return properties.getCloudinary().getCloudName();
    }
}
