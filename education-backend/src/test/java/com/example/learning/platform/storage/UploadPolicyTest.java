package com.example.learning.platform.storage;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class UploadPolicyTest {

    private final UploadPolicy policy = new UploadPolicy(new StorageProperties());

    @Test
    void acceptsSupportedTypes() {
        assertEquals(UploadPolicy.MediaCategory.VIDEO, policy.validate("bai1.mp4", "video/mp4", 5_000_000L).category());
        assertEquals(UploadPolicy.MediaCategory.IMAGE, policy.validate("anh.JPG", "image/jpeg", 1000L).category());
        assertEquals(UploadPolicy.MediaCategory.DOCUMENT, policy.validate("de.pdf", "application/pdf", 1000L).category());
        assertEquals(UploadPolicy.MediaCategory.DOCUMENT, policy.validate("giao-an.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document", 1000L).category());
        assertEquals("raw", CloudinaryStorageService.resourceTypeFor(
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"));
        assertEquals("image", CloudinaryStorageService.resourceTypeFor("application/pdf"));
    }

    @Test
    void fillsMissingContentTypeFromExtension() {
        assertEquals("video/x-m4v", policy.validate("clip.m4v", "", 1000L).contentType());
        assertEquals("application/pdf", policy.validate("de.pdf", null, 1000L).contentType());
    }

    @Test
    void rejectsMismatchedContentType() {
        assertThrows(IllegalArgumentException.class, () -> policy.validate("de.pdf", "text/html", 1000L));
    }

    @Test
    void rejectsDangerousAndUnsupportedFiles() {
        assertThrows(UploadPolicy.UnsafeFilenameException.class, () -> policy.validate("shell.php.png", "image/png", 10L));
        assertThrows(UploadPolicy.UnsafeFilenameException.class, () -> policy.validate("../a.png", "image/png", 10L));
        assertThrows(UploadPolicy.UnsafeFilenameException.class, () -> policy.validate("a.doc", "application/msword", 10L));
        assertThrows(IllegalArgumentException.class, () -> policy.validate(null, "image/png", 10L));
    }

    @Test
    void enforcesSizeLimitsPerCategory() {
        assertThrows(IllegalArgumentException.class, () -> policy.validate("a.png", "image/png", 0L));
        assertThrows(IllegalArgumentException.class, () -> policy.validate("a.png", "image/png", null));
        assertThrows(IllegalArgumentException.class, () -> policy.validate("a.png", "image/png", 10L * 1024 * 1024 + 1));
        assertDoesNotThrow(() -> policy.validate("a.mp4", "video/mp4", 100L * 1024 * 1024));
        assertThrows(IllegalArgumentException.class, () -> policy.validate("a.mp4", "video/mp4", 100L * 1024 * 1024 + 1));
    }
}
