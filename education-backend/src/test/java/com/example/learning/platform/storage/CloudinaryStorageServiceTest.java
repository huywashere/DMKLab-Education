package com.example.learning.platform.storage;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.TreeMap;

import static org.junit.jupiter.api.Assertions.*;

class CloudinaryStorageServiceTest {

    private StorageProperties properties;
    private CloudinaryStorageService service;

    @BeforeEach
    void setUp() {
        properties = new StorageProperties();
        properties.setProvider("cloudinary");
        StorageProperties.CloudinaryProperties c = properties.getCloudinary();
        c.setCloudName("demo-cloud");
        c.setApiKey("123456789012345");
        c.setApiSecret("test-secret");
        c.setRootFolder("dmklab");
        service = new CloudinaryStorageService(properties);
        service.clock = Clock.fixed(Instant.ofEpochSecond(1_700_000_000L), ZoneOffset.UTC);
    }

    @Test
    void signatureMatchesCloudinaryDocumentedExample() {
        // Ví dụ trong tài liệu Cloudinary: timestamp=1315060510, secret "abcd"
        Map<String, String> params = Map.of("timestamp", "1315060510");
        assertEquals("a21ad0f63beb4de2e5575204b79ab90bffb02c10",
                CloudinaryStorageService.sign(params, "abcd", "sha1"));
    }

    @Test
    void signsParamsSortedAlphabeticallyWithSha256Option() {
        Map<String, String> params = new TreeMap<>(Map.of("timestamp", "1", "public_id", "a/b"));
        String sha1 = CloudinaryStorageService.sign(params, "s", "sha1");
        String sha256 = CloudinaryStorageService.sign(params, "s", "sha256");
        assertEquals(40, sha1.length());
        assertEquals(64, sha256.length());
        assertNotEquals(sha1, sha256.substring(0, 40));
    }

    @Test
    void createsSignedVideoUploadWithoutLeakingSecret() {
        properties.getCloudinary().setHlsEager(""); // eager có test riêng bên dưới
        StorageDto.PresignedUploadResponse res = service.createPresignedUploadUrl(
                "Toán lớp 5 - phân số.mp4", "video/mp4", 5_000_000L, "videos");

        assertTrue(res.isLiveConfigured());
        assertEquals("POST_FORM", res.getUploadMethod());
        assertEquals("https://api.cloudinary.com/v1_1/demo-cloud/video/upload", res.getUploadUrl());
        assertEquals("file", res.getFileFieldName());

        Map<String, String> fields = res.getFormFields();
        assertEquals("123456789012345", fields.get("api_key"));
        assertEquals("1700000000", fields.get("timestamp"));
        String publicId = fields.get("public_id");
        assertTrue(publicId.startsWith("dmklab/videos/"));
        assertFalse(publicId.endsWith(".mp4"), "public_id của video/ảnh không kèm đuôi file");
        assertTrue(publicId.matches("[a-zA-Z0-9_/-]+"));

        // Chữ ký phải khớp với đúng các tham số được gửi (trừ api_key, signature, file)
        String expected = CloudinaryStorageService.sign(
                Map.of("public_id", publicId, "timestamp", "1700000000"), "test-secret", "sha1");
        assertEquals(expected, fields.get("signature"));
        assertEquals(Map.of("public_id", publicId, "timestamp", "1700000000",
                "api_key", "123456789012345", "signature", expected), fields);
        assertFalse(fields.containsValue("test-secret"));

        assertEquals("video/upload/" + publicId + ".mp4", res.getStorageKey());
        assertEquals("https://res.cloudinary.com/demo-cloud/video/upload/" + publicId + ".mp4", res.getPublicCdnUrl());
    }

    @Test
    void pdfAndImagesUseImageResourceType() {
        StorageDto.PresignedUploadResponse pdf = service.createPresignedUploadUrl(
                "de-cuong.pdf", "application/pdf", 1000L, "documents");
        assertEquals("https://api.cloudinary.com/v1_1/demo-cloud/image/upload", pdf.getUploadUrl());
        assertTrue(pdf.getStorageKey().startsWith("image/upload/dmklab/documents/"));
        assertTrue(pdf.getStorageKey().endsWith(".pdf"));
    }

    @Test
    void sanitizesTraversalInNameAndDirectory() {
        String publicId = CloudinaryStorageService.buildPublicId("dmklab", "../../etc//x", "../../bad name!.png");
        assertFalse(publicId.contains(".."));
        assertFalse(publicId.contains("//"));
        assertTrue(publicId.startsWith("dmklab/"));
        assertTrue(publicId.endsWith("_bad_name_"));
    }

    @Test
    void notConfiguredReturnsNoSignature() {
        properties.getCloudinary().setApiSecret("");
        StorageDto.PresignedUploadResponse res = service.createPresignedUploadUrl("a.png", "image/png", 10L, "images");
        assertFalse(res.isLiveConfigured());
        assertNull(res.getFormFields());
        assertFalse(service.getProviderInfo().isConfigured());
    }

    @Test
    void buildsHlsUrlWithAutoStreamingProfileForVideosOnly() {
        assertEquals("https://res.cloudinary.com/demo-cloud/video/upload/sp_auto/dmklab/videos/abc_bai1.m3u8",
                service.getHlsUrl("video/upload/dmklab/videos/abc_bai1.mp4"));
        assertNull(service.getHlsUrl("image/upload/dmklab/images/a.png"));
        assertNull(service.getHlsUrl(null));
    }

    @Test
    void eagerHlsIsSignedByDefaultOnlyForVideosAndCanBeTurnedOff() {
        properties.getCloudinary().setHlsEager("");
        assertFalse(service.createPresignedUploadUrl("a.mp4", "video/mp4", 10L, "videos")
                .getFormFields().containsKey("eager"));

        properties.getCloudinary().setHlsEager(new StorageProperties().getCloudinary().getHlsEager());
        Map<String, String> video = service.createPresignedUploadUrl("a.mp4", "video/mp4", 10L, "videos").getFormFields();
        // Phải tạo đúng bản mà URL phát sp_auto/<id>.m3u8 sẽ đọc.
        assertEquals("sp_auto/m3u8", video.get("eager"));
        assertEquals("true", video.get("eager_async"));
        // Chữ ký phải bao gồm eager và eager_async, nếu không Cloudinary từ chối.
        Map<String, String> signed = new TreeMap<>(video);
        signed.remove("api_key");
        signed.remove("signature");
        assertEquals(CloudinaryStorageService.sign(signed, "test-secret", "sha1"), video.get("signature"));

        Map<String, String> image = service.createPresignedUploadUrl("a.png", "image/png", 10L, "images").getFormFields();
        assertFalse(image.containsKey("eager"));
    }
}
