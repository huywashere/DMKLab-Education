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

    /** Xoá hẳn tệp khỏi kho. Tệp đã không còn ở đó thì coi như xoá xong (bấm xoá lại được). */
    default void delete(String storageKey) {
        // shortcut: chỉ Cloudinary xoá được; khi dùng R2 thật thì thêm DeleteObject bằng S3Client.
        throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.NOT_IMPLEMENTED, "Kho lưu trữ đang dùng chưa hỗ trợ xoá tệp.");
    }

    /**
     * Mã của tệp trong kho tri thức của gia sư AI (tài liệu được quét tự động từ kho), hoặc null nếu kho này
     * không được quét. Dùng để gỡ tài liệu khỏi gia sư AI khi xoá tệp gốc.
     */
    default String knowledgeRef(String storageKey) {
        return null;
    }
}
