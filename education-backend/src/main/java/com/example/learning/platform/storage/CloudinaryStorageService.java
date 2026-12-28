package com.example.learning.platform.storage;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Tải tệp thẳng từ trình duyệt lên Cloudinary bằng chữ ký do backend cấp (signed upload).
 * API secret không bao giờ rời khỏi backend; trình duyệt chỉ nhận api_key, timestamp,
 * public_id và chữ ký, rồi POST multipart/form-data tới
 * https://api.cloudinary.com/v1_1/&lt;cloud_name&gt;/&lt;resource_type&gt;/upload.
 */
@Slf4j
@Service
@ConditionalOnProperty(prefix = "app.storage", name = "provider", havingValue = "cloudinary")
public class CloudinaryStorageService implements StorageService {

    static final String API_BASE = "https://api.cloudinary.com/v1_1/";
    static final String DELIVERY_BASE = "https://res.cloudinary.com/";
    /** Chữ ký Cloudinary có hiệu lực 1 giờ tính từ timestamp. */
    static final int SIGNATURE_VALIDITY_SECONDS = 3600;

    /** Khoá tệp Cloudinary đã tách: loại tài nguyên (image/video/raw) và public_id. */
    record Ref(String resourceType, String publicId) {
    }

    private record DestroyResult(String result) {
    }

    private final StorageProperties properties;
    private final RestClient http;
    Clock clock = Clock.systemUTC();

    @org.springframework.beans.factory.annotation.Autowired
    public CloudinaryStorageService(StorageProperties properties) {
        this(properties, RestClient.builder().requestFactory(timeouts()).build());
    }

    CloudinaryStorageService(StorageProperties properties, RestClient http) {
        this.properties = properties;
        this.http = http;
        StorageProperties.CloudinaryProperties c = properties.getCloudinary();
        if (c.isConfigured()) {
            log.info("[STORAGE] Cloudinary signed upload đã sẵn sàng. Cloud: {}, thư mục gốc: {}", c.getCloudName(), c.getRootFolder());
        } else {
            log.warn("[STORAGE] STORAGE_PROVIDER=cloudinary nhưng thiếu CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET: chưa thể tải lên.");
        }
    }

    @Override
    public StorageDto.PresignedUploadResponse createPresignedUploadUrl(
            String originalFilename, String contentType, long fileSizeBytes, String directory) {

        StorageProperties.CloudinaryProperties c = properties.getCloudinary();
        String resourceType = resourceTypeFor(contentType);
        String extension = extensionOf(originalFilename);
        String publicId = buildPublicId(c.getRootFolder(), directory, originalFilename);
        // Tệp "raw" (Word) giữ đuôi ngay trong public_id; image/video thì Cloudinary tự thêm đuôi khi phát.
        if ("raw".equals(resourceType) && !extension.isEmpty()) publicId = publicId + "." + extension;
        String storageKey = resourceType + "/upload/" + publicId
                + ("raw".equals(resourceType) || extension.isEmpty() ? "" : "." + extension);

        if (!c.isConfigured()) {
            return StorageDto.PresignedUploadResponse.builder()
                    .uploadMethod("POST_FORM")
                    .storageKey(storageKey)
                    .expiresInSeconds(0)
                    .provider("Cloudinary (chưa cấu hình)")
                    .isLiveConfigured(false)
                    .message("Chưa cấu hình Cloudinary. Vui lòng đặt CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET trong file .env.")
                    .build();
        }

        String timestamp = String.valueOf(clock.instant().getEpochSecond());
        Map<String, String> signedParams = new TreeMap<>();
        signedParams.put("public_id", publicId);
        signedParams.put("timestamp", timestamp);
        String eager = c.getHlsEager();
        if ("video".equals(resourceType) && eager != null && !eager.isBlank()) {
            // Mọi tham số gửi kèm (trừ file, api_key) đều phải nằm trong chữ ký.
            signedParams.put("eager", eager.trim());
            signedParams.put("eager_async", "true");
        }
        String signature = sign(signedParams, c.getApiSecret(), c.getSignatureAlgorithm());

        Map<String, String> formFields = new LinkedHashMap<>(signedParams);
        formFields.put("api_key", c.getApiKey());
        // Lưu ý: không thêm trường nào khác vào form mà không ký, nếu không Cloudinary sẽ từ chối chữ ký.
        formFields.put("signature", signature);

        log.info("[STORAGE_CLOUDINARY] Đã cấp chữ ký upload cho public_id: {} ({}, {} bytes)", publicId, resourceType, fileSizeBytes);

        return StorageDto.PresignedUploadResponse.builder()
                .uploadUrl(API_BASE + c.getCloudName() + "/" + resourceType + "/upload")
                .uploadMethod("POST_FORM")
                .formFields(formFields)
                .fileFieldName("file")
                .storageKey(storageKey)
                .publicCdnUrl(getPublicUrl(storageKey))
                .hlsStreamingUrl(getHlsUrl(storageKey))
                .expiresInSeconds(SIGNATURE_VALIDITY_SECONDS)
                .provider("Cloudinary (Signed Upload)")
                .isLiveConfigured(true)
                .message("Chữ ký upload Cloudinary hợp lệ trong 1 giờ. Trình duyệt tải thẳng lên Cloudinary.")
                .build();
    }

    @Override
    public String getPublicUrl(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) return "";
        return DELIVERY_BASE + properties.getCloudinary().getCloudName() + "/" + storageKey.replaceAll("^/+", "");
    }

    /**
     * HLS đa độ phân giải của Cloudinary: thêm "sp_auto" (streaming profile tự động) và đổi đuôi
     * thành .m3u8, ví dụ https://res.cloudinary.com/&lt;cloud&gt;/video/upload/sp_auto/&lt;public_id&gt;.m3u8.
     */
    @Override
    public String getHlsUrl(String storageKey) {
        Ref ref = parseKey(storageKey);
        if (ref == null || !"video".equals(ref.resourceType())) return null;
        return DELIVERY_BASE + properties.getCloudinary().getCloudName() + "/video/upload/sp_auto/" + ref.publicId() + ".m3u8";
    }

    /** Xoá bằng Admin API "destroy" có chữ ký; invalidate để CDN thôi phát bản đã lưu đệm. */
    @Override
    public void delete(String storageKey) {
        Ref ref = parseKey(storageKey);
        if (ref == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Khoá tệp không phải của Cloudinary.");
        }
        StorageProperties.CloudinaryProperties c = properties.getCloudinary();
        if (!c.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Chưa cấu hình Cloudinary.");
        }
        Map<String, String> params = new TreeMap<>();
        params.put("public_id", ref.publicId());
        params.put("invalidate", "true");
        params.put("timestamp", String.valueOf(clock.instant().getEpochSecond()));
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        params.forEach(form::add);
        form.add("api_key", c.getApiKey());
        form.add("signature", sign(params, c.getApiSecret(), c.getSignatureAlgorithm()));

        DestroyResult res;
        try {
            res = http.post().uri(API_BASE + c.getCloudName() + "/" + ref.resourceType() + "/destroy")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(DestroyResult.class);
        } catch (RestClientException e) {
            log.warn("[STORAGE_CLOUDINARY] Không xoá được {}: {}", storageKey, e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Cloudinary chưa xoá được tệp, thử lại sau.");
        }
        String result = res == null ? null : res.result();
        if (!"ok".equals(result) && !"not found".equals(result)) {
            log.warn("[STORAGE_CLOUDINARY] Xoá {} trả về: {}", storageKey, result);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Cloudinary chưa xoá được tệp, thử lại sau.");
        }
        log.info("[STORAGE_CLOUDINARY] Đã xoá {} ({})", storageKey, result);
    }

    /** Cùng dạng mã mà CloudinaryDocumentSource đặt cho tài liệu nạp vào gia sư AI: "&lt;loại&gt;/&lt;public_id&gt;". */
    @Override
    public String knowledgeRef(String storageKey) {
        Ref ref = parseKey(storageKey);
        return ref == null ? null : ref.resourceType() + "/" + ref.publicId();
    }

    /**
     * "video/upload/dmklab/videos/x.mp4" → (video, dmklab/videos/x). Ảnh và video bỏ đuôi (Cloudinary tự thêm khi phát);
     * raw giữ đuôi trong public_id. Khoá không phải dạng "&lt;loại&gt;/upload/..." trả null.
     */
    static Ref parseKey(String storageKey) {
        if (storageKey == null) return null;
        String key = storageKey.replaceAll("^/+", "");
        int at = key.indexOf("/upload/");
        if (at <= 0) return null;
        String type = key.substring(0, at);
        if (!List.of("image", "video", "raw").contains(type)) return null;
        String publicId = key.substring(at + "/upload/".length());
        if (!"raw".equals(type)) {
            int slash = publicId.lastIndexOf('/');
            int dot = publicId.lastIndexOf('.');
            if (dot > slash) publicId = publicId.substring(0, dot);
        }
        return publicId.isBlank() ? null : new Ref(type, publicId);
    }

    private static SimpleClientHttpRequestFactory timeouts() {
        SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(java.time.Duration.ofSeconds(10));
        f.setReadTimeout(java.time.Duration.ofSeconds(30));
        return f;
    }

    @Override
    public StorageDto.StorageProviderInfo getProviderInfo() {
        StorageProperties.CloudinaryProperties c = properties.getCloudinary();
        boolean configured = c.isConfigured();
        return StorageDto.StorageProviderInfo.builder()
                .activeProvider("CLOUDINARY")
                .endpoint(API_BASE + (configured ? c.getCloudName() : "<CLOUDINARY_CLOUD_NAME>"))
                .bucket(c.getRootFolder())
                .publicCdnUrl(DELIVERY_BASE + (configured ? c.getCloudName() : "<CLOUDINARY_CLOUD_NAME>"))
                .configured(configured)
                .zeroEgressFee(false)
                .supportedFeatures(List.of(
                        "Signed direct upload (trình duyệt tải thẳng lên Cloudinary, API secret chỉ nằm ở backend)",
                        "Video, hình ảnh và tài liệu PDF",
                        "CDN phân phối toàn cầu của Cloudinary"
                ))
                .guide(configured
                        ? "Cloudinary đang ở trạng thái KẾT NỐI THỰC TẾ (LIVE)."
                        : "Vui lòng đặt CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET trong file .env.")
                .build();
    }

    /**
     * Thuật toán ký của Cloudinary: sắp xếp tham số theo tên, nối "tên=giá trị" bằng "&",
     * nối thẳng API secret vào cuối, băm SHA-1 (hoặc SHA-256) và mã hóa hex chữ thường.
     */
    static String sign(Map<String, String> params, String apiSecret, String algorithm) {
        String toSign = new TreeMap<>(params).entrySet().stream()
                .filter(e -> e.getValue() != null && !e.getValue().isEmpty())
                .map(e -> e.getKey() + "=" + e.getValue())
                .collect(Collectors.joining("&")) + apiSecret;
        String jcaName = "sha256".equalsIgnoreCase(algorithm) ? "SHA-256" : "SHA-1";
        try {
            byte[] digest = MessageDigest.getInstance(jcaName).digest(toSign.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(jcaName + " không khả dụng", e);
        }
    }

    static String resourceTypeFor(String contentType) {
        String ct = contentType == null ? "" : contentType.toLowerCase(Locale.ROOT);
        // Cloudinary xử lý PDF như một tài nguyên "image" (có thể xem trước từng trang); Word không phải ảnh nên là "raw".
        if (ct.startsWith("video/")) return "video";
        if (ct.contains("wordprocessingml")) return "raw";
        return "image";
    }

    static String buildPublicId(String rootFolder, String directory, String originalFilename) {
        String root = sanitizePath(rootFolder);
        String dir = sanitizePath(directory);
        String raw = (originalFilename == null || originalFilename.isBlank()) ? "asset" : originalFilename;
        String base = raw.replace("\\", "/");
        base = base.substring(base.lastIndexOf('/') + 1);
        int dot = base.lastIndexOf('.');
        if (dot > 0) base = base.substring(0, dot);
        String clean = base.replace("..", "_").replaceAll("[^a-zA-Z0-9_-]", "_");
        if (clean.isBlank()) clean = "asset";
        if (clean.length() > 80) clean = clean.substring(0, 80);
        String name = UUID.randomUUID() + "_" + clean;
        return java.util.stream.Stream.of(root, dir, name)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.joining("/"));
    }

    private static String sanitizePath(String path) {
        if (path == null) return "";
        return path.replace("..", "_")
                .replaceAll("[^a-zA-Z0-9_/-]", "_")
                .replaceAll("/{2,}", "/")
                .replaceAll("^/+|/+$", "");
    }

    private static String extensionOf(String filename) {
        if (filename == null) return "";
        int dot = filename.lastIndexOf('.');
        if (dot < 0 || dot == filename.length() - 1) return "";
        return filename.substring(dot + 1).toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }
}
