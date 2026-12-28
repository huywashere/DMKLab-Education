package com.example.learning.platform.media;

import com.example.learning.ai.knowledge.KnowledgeService;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import com.example.learning.content.service.ContentService;
import com.example.learning.platform.storage.StorageDto;
import com.example.learning.platform.storage.StorageProperties;
import com.example.learning.platform.storage.StorageService;
import com.example.learning.platform.storage.UploadPolicy;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class MediaServiceTest {

    private MediaAssetRepository assets;
    private LessonRepository lessons;
    private ContentService contentService;
    private StorageService storage;
    private KnowledgeService knowledge;
    private MediaService service;

    @BeforeEach
    void setUp() {
        assets = mock(MediaAssetRepository.class);
        lessons = mock(LessonRepository.class);
        contentService = mock(ContentService.class);
        storage = mock(StorageService.class);
        knowledge = mock(KnowledgeService.class);
        service = new MediaService(assets, lessons, contentService, storage, new UploadPolicy(new StorageProperties()), knowledge);

        when(storage.getProviderInfo()).thenReturn(StorageDto.StorageProviderInfo.builder().activeProvider("CLOUDINARY").build());
        when(storage.getPublicUrl(any())).thenAnswer(inv -> "https://cdn.example/" + inv.getArgument(0));
        when(storage.getHlsUrl(any())).thenAnswer(inv -> "https://cdn.example/hls/" + inv.getArgument(0) + ".m3u8");
        when(assets.save(any(MediaAsset.class))).thenAnswer(inv -> {
            MediaAsset a = inv.getArgument(0);
            if (a.getId() == null) a.setId(UUID.randomUUID());
            return a;
        });
    }

    @Test
    void registersVideoAndAttachesToLessonUsingServerComputedHlsUrl() {
        UUID lessonId = UUID.randomUUID();
        Lesson lesson = Lesson.builder().id(lessonId).title("Phân số").build();
        when(lessons.findById(lessonId)).thenReturn(Optional.of(lesson));
        String key = "video/upload/dmklab/videos/abc_bai1.mp4";

        MediaDto.AssetItem item = service.register(
                new MediaDto.RegisterRequest(key, "bai1.mp4", "video/mp4", 5_000_000L, lessonId, 754), UUID.randomUUID());

        assertEquals("VIDEO", item.category());
        assertEquals("https://cdn.example/" + key, item.url());
        assertEquals(lessonId, item.lessonId());
        assertEquals("Phân số", item.lessonTitle());
        // Bài học phát bằng HLS do backend tính, kèm thời lượng thật của video
        assertEquals("https://cdn.example/hls/" + key + ".m3u8", lesson.getVideoUrl());
        assertEquals(754, lesson.getVideoDurationSeconds());
        verify(lessons).save(lesson);
        verify(contentService).evictContentCaches();
    }

    @Test
    void rejectsKeysThatTraverseOrDoNotMatchCategory() {
        assertThrows(ResponseStatusException.class, () -> service.register(
                new MediaDto.RegisterRequest("video/upload/../secret.mp4", "a.mp4", "video/mp4", 10L, null, null), null));
        assertThrows(ResponseStatusException.class, () -> service.register(
                new MediaDto.RegisterRequest("https://evil.example/videos/a.mp4", "a.mp4", "video/mp4", 10L, null, null), null));
        assertThrows(ResponseStatusException.class, () -> service.register(
                new MediaDto.RegisterRequest("image/upload/dmklab/images/a.mp4", "a.mp4", "video/mp4", 10L, null, null), null));
        verify(assets, never()).save(any());
    }

    @Test
    void rejectsDuplicateRegistration() {
        when(assets.existsByStorageKey("video/upload/dmklab/videos/a.mp4")).thenReturn(true);
        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> service.register(
                new MediaDto.RegisterRequest("video/upload/dmklab/videos/a.mp4", "a.mp4", "video/mp4", 10L, null, null), null));
        assertEquals(409, ex.getStatusCode().value());
    }

    @Test
    void onlyVideosCanBeAttachedToLessons() {
        UUID assetId = UUID.randomUUID();
        MediaAsset image = MediaAsset.builder().id(assetId).category("IMAGE").url("u").build();
        when(assets.findById(assetId)).thenReturn(Optional.of(image));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.assignToLesson(assetId, new MediaDto.AssignLessonRequest(UUID.randomUUID(), null)));
        assertEquals(400, ex.getStatusCode().value());
        verify(lessons, never()).save(any());
    }

    @Test
    void deletingTheVideoALessonPlaysLeavesTheLessonWithoutVideo() {
        UUID assetId = UUID.randomUUID();
        UUID lessonId = UUID.randomUUID();
        MediaAsset video = MediaAsset.builder().id(assetId).category("VIDEO").storageKey("video/upload/v.mp4")
                .url("https://cdn/v.mp4").hlsUrl("https://cdn/v.m3u8").lessonId(lessonId).build();
        Lesson lesson = Lesson.builder().id(lessonId).title("Bài 2").videoUrl("https://cdn/v.m3u8").videoDurationSeconds(6).build();
        when(assets.findById(assetId)).thenReturn(Optional.of(video));
        when(lessons.findByVideoUrlIn(List.of("https://cdn/v.m3u8", "https://cdn/v.mp4"))).thenReturn(List.of(lesson));

        assertEquals("Bài 2", service.delete(assetId).lessonTitle());

        var order = inOrder(storage, assets);
        order.verify(storage).delete("video/upload/v.mp4");
        order.verify(assets).delete(video);
        assertNull(lesson.getVideoUrl());
        assertEquals(0, lesson.getVideoDurationSeconds());
        verify(contentService).evictContentCaches();
        verify(knowledge, never()).deleteBySourceRef(any());
    }

    @Test
    void deleteLeavesLessonsAloneWhenNoLessonPlaysTheFile() {
        UUID assetId = UUID.randomUUID();
        // Bài đã gắn video khác sau đó: không bài nào còn phát URL cũ.
        when(assets.findById(assetId)).thenReturn(Optional.of(MediaAsset.builder().id(assetId).category("VIDEO")
                .storageKey("video/upload/old.mp4").url("https://cdn/old.mp4").hlsUrl("https://cdn/old.m3u8")
                .lessonId(UUID.randomUUID()).build()));
        when(lessons.findByVideoUrlIn(any())).thenReturn(List.of());

        assertNull(service.delete(assetId).lessonTitle());
        verify(lessons, never()).save(any());
        verify(contentService, never()).evictContentCaches();
    }

    @Test
    void deletingADocumentAlsoRemovesItFromTheTutorAndStorageFailureChangesNothing() {
        UUID docId = UUID.randomUUID();
        MediaAsset doc = MediaAsset.builder().id(docId).category("DOCUMENT").storageKey("image/upload/d/x.pdf").url("u").build();
        when(assets.findById(docId)).thenReturn(Optional.of(doc));
        when(storage.knowledgeRef("image/upload/d/x.pdf")).thenReturn("image/d/x");

        service.delete(docId);
        verify(knowledge).deleteBySourceRef("image/d/x");
        verify(assets).delete(doc);

        reset(assets, knowledge);
        when(assets.findById(docId)).thenReturn(Optional.of(doc));
        doThrow(new ResponseStatusException(org.springframework.http.HttpStatus.BAD_GATEWAY)).when(storage).delete(any());
        assertThrows(ResponseStatusException.class, () -> service.delete(docId));
        verify(assets, never()).delete(any());
        verify(knowledge, never()).deleteBySourceRef(any());
    }

    @Test
    void listLoadsLessonTitlesInOneQuery() {
        UUID l1 = UUID.randomUUID();
        when(assets.findTop200ByOrderByCreatedAtDesc()).thenReturn(List.of(
                MediaAsset.builder().id(UUID.randomUUID()).category("VIDEO").lessonId(l1).build(),
                MediaAsset.builder().id(UUID.randomUUID()).category("VIDEO").lessonId(l1).build(),
                MediaAsset.builder().id(UUID.randomUUID()).category("IMAGE").build()));
        when(lessons.findAllById(any())).thenReturn(List.of(Lesson.builder().id(l1).title("Bài 1").build()));

        List<MediaDto.AssetItem> items = service.listRecent();

        assertEquals(3, items.size());
        assertEquals("Bài 1", items.get(0).lessonTitle());
        assertNull(items.get(2).lessonTitle());
        verify(lessons, times(1)).findAllById(any());
    }
}
