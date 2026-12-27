package com.example.learning.platform.storage;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Data
@Configuration
@ConfigurationProperties(prefix = "app.storage")
public class StorageProperties {

    private String provider = "r2"; // "cloudinary", "r2" hoặc "minio" / "s3"
    private R2Properties r2 = new R2Properties();
    private S3Properties s3 = new S3Properties();
    private CloudinaryProperties cloudinary = new CloudinaryProperties();
    private LimitProperties limits = new LimitProperties();

    /** Giới hạn dung lượng tệp tải lên theo loại, áp dụng cho mọi nhà cung cấp. */
    @Data
    public static class LimitProperties {
        private long maxVideoBytes = 100L * 1024 * 1024;    // 100 MB
        private long maxImageBytes = 10L * 1024 * 1024;     // 10 MB
        private long maxDocumentBytes = 10L * 1024 * 1024;  // 10 MB
    }

    @Data
    public static class CloudinaryProperties {
        private String cloudName;
        private String apiKey;
        private String apiSecret;
        /** Thư mục gốc trên Cloudinary, mọi public_id sẽ nằm dưới thư mục này. */
        private String rootFolder = "dmklab";
        /**
         * "sha1" (mặc định của Cloudinary) hoặc "sha256". Chỉ đặt "sha256" khi tài khoản Cloudinary
         * đã được cấu hình dùng thuật toán ký SHA-256.
         */
        private String signatureAlgorithm = "sha1";
        /**
         * Biến đổi "eager" yêu cầu Cloudinary tạo sẵn bản HLS ngay khi tải video lên (chạy nền),
         * khớp đúng URL phát sp_auto/&lt;id&gt;.m3u8 (sp_auto phải đứng riêng, không ghép thêm biến đổi khác).
         * Để trống thì Cloudinary chỉ chuyển mã ở lần phát đầu: người xem đầu tiên phải chờ và hình dễ mờ.
         */
        private String hlsEager = "sp_auto/m3u8";

        public boolean isConfigured() {
            return cloudName != null && !cloudName.isBlank()
                    && apiKey != null && !apiKey.isBlank()
                    && apiSecret != null && !apiSecret.isBlank();
        }
    }

    @Data
    public static class R2Properties {
        private String accountId;
        private String bucket = "education-media";
        private String accessKey;
        private String secretKey;
        private String publicUrl = "https://media.dmklab.edu.vn";
        private int presignedExpirySeconds = 900;

        public String getEndpoint() {
            if (accountId != null && !accountId.isBlank()) {
                return "https://" + accountId.trim() + ".r2.cloudflarestorage.com";
            }
            return null;
        }

        public boolean isConfigured() {
            return accountId != null && !accountId.isBlank()
                    && accessKey != null && !accessKey.isBlank()
                    && secretKey != null && !secretKey.isBlank()
                    && !"mock-key".equalsIgnoreCase(accessKey);
        }
    }

    @Data
    public static class S3Properties {
        private String endpoint = "http://localhost:9000";
        private String bucket = "education-media";
        private String accessKey = "minioadmin";
        private String secretKey = "minioadmin";
        private String region = "us-east-1";
    }
}
