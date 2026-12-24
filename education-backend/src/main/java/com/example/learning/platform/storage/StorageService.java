package com.example.learning.platform.storage;

public interface StorageService {

    /**
     * Cấp Presigned Upload URL cho Client tải tệp tin thẳng lên Cloudflare R2 / S3
     * Không qua CPU & băng thông của Spring Boot (Zero Server Load).
     */
    StorageDto.PresignedUploadResponse createPresignedUploadUrl(
            String originalFilename,
            String contentType,
            long fileSizeBytes,
            String directory
    );

    /**
     * Lấy URL công khai CDN (Cloudflare Custom Domain / R2.dev)
     */
    String getPublicUrl(String storageKey);

    /**
     * URL phát HLS (.m3u8) đa độ phân giải cho một video đã tải lên, hoặc null nếu nhà cung cấp
     * không tự tạo được HLS (khi đó phát thẳng tệp gốc).
     */
    default String getHlsUrl(String storageKey) {
        return null;
    }

    /**
     * Kiểm tra trạng thái và thông tin nhà cung cấp lưu trữ (R2 vs S3)
     */
    StorageDto.StorageProviderInfo getProviderInfo();
}
