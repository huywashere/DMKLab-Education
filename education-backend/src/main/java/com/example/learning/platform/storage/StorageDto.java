package com.example.learning.platform.storage;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

public class StorageDto {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PresignedUploadResponse {
        private String uploadUrl;
        /** "PUT" (gửi thân file thô, kiểu S3/R2) hoặc "POST_FORM" (multipart/form-data, kiểu Cloudinary). */
        private String uploadMethod;
        /** Các trường form đã ký, trình duyệt gửi kèm file (chỉ dùng với POST_FORM). */
        private Map<String, String> formFields;
        /** Tên trường chứa file trong form (POST_FORM). */
        private String fileFieldName;
        private String storageKey;
        private String publicCdnUrl;
        private String hlsStreamingUrl;
        private int expiresInSeconds;
        private String provider;
        private boolean isLiveConfigured;
        private String message;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class StorageProviderInfo {
        private String activeProvider;
        private String endpoint;
        private String bucket;
        private String publicCdnUrl;
        private boolean configured;
        private boolean zeroEgressFee;
        private List<String> supportedFeatures;
        private String guide;
    }
}
