package com.example.learning.platform.storage;

import com.example.learning.platform.security.FileSignatureValidator;
import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.Map;
import java.util.List;

/**
 * Kiểm tra yêu cầu tải lên trước khi cấp URL/chữ ký: tên file, loại file, MIME type khai báo
 * và dung lượng. Áp dụng chung cho mọi nhà cung cấp lưu trữ.
 */
@Component
public class UploadPolicy {

    public enum MediaCategory {
        VIDEO("videos"), IMAGE("images"), DOCUMENT("documents");

        private final String directory;

        MediaCategory(String directory) {
            this.directory = directory;
        }

        public String getDirectory() {
            return directory;
        }
    }

    /** Kết quả kiểm tra hợp lệ. */
    public record ValidatedUpload(String filename, String extension, String contentType,
                                  long sizeBytes, MediaCategory category) {
    }

    private record TypeRule(MediaCategory category, List<String> contentTypes) {
        String defaultContentType() {
            return contentTypes.get(0);
        }
    }

    private static final Map<String, TypeRule> RULES = Map.ofEntries(
            Map.entry("mp4", new TypeRule(MediaCategory.VIDEO, List.of("video/mp4"))),
            Map.entry("m4v", new TypeRule(MediaCategory.VIDEO, List.of("video/x-m4v", "video/mp4"))),
            Map.entry("mov", new TypeRule(MediaCategory.VIDEO, List.of("video/quicktime"))),
            Map.entry("webm", new TypeRule(MediaCategory.VIDEO, List.of("video/webm"))),
            Map.entry("png", new TypeRule(MediaCategory.IMAGE, List.of("image/png"))),
            Map.entry("jpg", new TypeRule(MediaCategory.IMAGE, List.of("image/jpeg"))),
            Map.entry("jpeg", new TypeRule(MediaCategory.IMAGE, List.of("image/jpeg"))),
            Map.entry("webp", new TypeRule(MediaCategory.IMAGE, List.of("image/webp"))),
            Map.entry("svg", new TypeRule(MediaCategory.IMAGE, List.of("image/svg+xml"))),
            Map.entry("pdf", new TypeRule(MediaCategory.DOCUMENT, List.of("application/pdf"))),
            Map.entry("docx", new TypeRule(MediaCategory.DOCUMENT,
                    List.of("application/vnd.openxmlformats-officedocument.wordprocessingml.document")))
    );

    private final StorageProperties properties;

    public UploadPolicy(StorageProperties properties) {
        this.properties = properties;
    }

    /**
     * @throws IllegalArgumentException với thông báo tiếng Việt khi yêu cầu không hợp lệ
     */
    public ValidatedUpload validate(String filename, String contentType, Long sizeBytes) {
        if (filename == null || filename.isBlank()) {
            throw new IllegalArgumentException("Thiếu tên tệp tin.");
        }
        String name = filename.trim();
        if (!FileSignatureValidator.isSafeFilename(name)) {
            throw new UnsafeFilenameException(name);
        }
        String ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        TypeRule rule = RULES.get(ext);
        if (rule == null) {
            throw new IllegalArgumentException("Định dạng ." + ext + " không được hỗ trợ.");
        }

        String declared = contentType == null ? "" : contentType.trim().toLowerCase(Locale.ROOT);
        int paramStart = declared.indexOf(';');
        if (paramStart >= 0) declared = declared.substring(0, paramStart).trim();
        // Một số trình duyệt không gửi MIME type: dùng MIME mặc định theo đuôi file.
        String effectiveType = declared.isEmpty() ? rule.defaultContentType() : declared;
        if (!rule.contentTypes().contains(effectiveType)) {
            throw new IllegalArgumentException("Loại nội dung " + effectiveType + " không khớp với đuôi tệp ." + ext + ".");
        }

        if (sizeBytes == null || sizeBytes <= 0) {
            throw new IllegalArgumentException("Dung lượng tệp không hợp lệ.");
        }
        long max = maxBytes(rule.category());
        if (sizeBytes > max) {
            throw new IllegalArgumentException("Tệp quá lớn: tối đa " + (max / (1024 * 1024)) + " MB cho loại tệp này.");
        }

        return new ValidatedUpload(name, ext, effectiveType, sizeBytes, rule.category());
    }

    public long maxBytes(MediaCategory category) {
        StorageProperties.LimitProperties limits = properties.getLimits();
        return switch (category) {
            case VIDEO -> limits.getMaxVideoBytes();
            case IMAGE -> limits.getMaxImageBytes();
            case DOCUMENT -> limits.getMaxDocumentBytes();
        };
    }

    /** Tên tệp chứa ký tự nguy hiểm / đuôi thực thi: controller ghi audit log riêng. */
    public static class UnsafeFilenameException extends IllegalArgumentException {
        private final String filename;

        public UnsafeFilenameException(String filename) {
            super("Tên tệp tin không hợp lệ hoặc chứa định dạng thực thi nguy hiểm bị cấm.");
            this.filename = filename;
        }

        public String getFilename() {
            return filename;
        }
    }
}
