package com.example.learning.platform.media;

import com.example.learning.ai.knowledge.KnowledgeService;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import com.example.learning.content.service.ContentService;
import com.example.learning.platform.storage.StorageService;
import com.example.learning.platform.storage.UploadPolicy;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Lưu danh sách tệp đã tải lên và gắn video vào bài học.
 * URL phát luôn do backend tính từ storage_key (không tin URL trình duyệt gửi lên).
 */
@Service
@RequiredArgsConstructor
public class MediaService {

    /** storage_key chỉ gồm ký tự an toàn, không có "..", không bắt đầu bằng "/". */
    static final Pattern SAFE_KEY = Pattern.compile("^[A-Za-z0-9][A-Za-z0-9_./-]{0,511}$");

    private final MediaAssetRepository mediaAssetRepository;
    private final LessonRepository lessonRepository;
    private final ContentService contentService;
    private final StorageService storageService;
    private final UploadPolicy uploadPolicy;
    private final KnowledgeService knowledgeService;

    @Transactional
    public MediaDto.AssetItem register(MediaDto.RegisterRequest req, UUID actorId) {
        UploadPolicy.ValidatedUpload upload = uploadPolicy.validate(req.filename(), req.contentType(), req.sizeBytes());
        String key = req.storageKey().trim();
        validateKey(key, upload.category());

        if (mediaAssetRepository.existsByStorageKey(key)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tệp này đã được ghi nhận trước đó.");
        }

        boolean isVideo = upload.category() == UploadPolicy.MediaCategory.VIDEO;
        MediaAsset asset = MediaAsset.builder()
                .storageKey(key)
                .provider(storageService.getProviderInfo().getActiveProvider())
                .category(upload.category().name())
                .originalFilename(upload.filename())
                .contentType(upload.contentType())
                .sizeBytes(upload.sizeBytes())
                .url(storageService.getPublicUrl(key))
                .hlsUrl(isVideo ? storageService.getHlsUrl(key) : null)
                .durationSeconds(positiveOrNull(req.durationSeconds()))
                .uploadedBy(actorId)
                .build();
        asset = mediaAssetRepository.save(asset);

        Lesson lesson = null;
        if (req.lessonId() != null) {
            lesson = attach(asset, req.lessonId(), req.durationSeconds());
        }
        return toItem(asset, lesson == null ? null : lesson.getTitle());
    }

    @Transactional
    public MediaDto.AssetItem assignToLesson(UUID assetId, MediaDto.AssignLessonRequest req) {
        MediaAsset asset = mediaAssetRepository.findById(assetId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tệp."));
        Lesson lesson = attach(asset, req.lessonId(), req.durationSeconds());
        return toItem(asset, lesson.getTitle());
    }

    /**
     * Xoá tệp. Xoá trên kho lưu trữ trước: kho lỗi thì không đổi gì và bấm xoá lại được. Video đang phát ở bài
     * nào thì bài đó trở về chưa có video; tài liệu thì gỡ luôn khỏi kho tri thức của gia sư AI.
     */
    @Transactional
    public MediaDto.AssetItem delete(UUID assetId) {
        MediaAsset asset = mediaAssetRepository.findById(assetId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tệp."));
        storageService.delete(asset.getStorageKey());

        // Tìm theo URL chứ không theo lesson_id: bài có thể phát tệp này mà không qua "gắn" (dữ liệu mẫu), hoặc
        // đã được gắn video khác sau đó (khi ấy giữ nguyên).
        List<String> urls = java.util.stream.Stream.of(asset.getHlsUrl(), asset.getUrl())
                .filter(u -> u != null && !u.isBlank()).toList();
        List<Lesson> playing = urls.isEmpty() ? List.of() : lessonRepository.findByVideoUrlIn(urls);
        for (Lesson lesson : playing) {
            lesson.setVideoUrl(null);
            lesson.setVideoDurationSeconds(0);
            lessonRepository.save(lesson);
        }
        if (!playing.isEmpty()) contentService.evictContentCaches();
        String lessonTitle = playing.isEmpty() ? null : playing.get(0).getTitle();
        if (UploadPolicy.MediaCategory.DOCUMENT.name().equals(asset.getCategory())) {
            knowledgeService.deleteBySourceRef(storageService.knowledgeRef(asset.getStorageKey()));
        }
        mediaAssetRepository.delete(asset);
        return toItem(asset, lessonTitle);
    }

    @Transactional(readOnly = true)
    public List<MediaDto.AssetItem> listRecent() {
        List<MediaAsset> assets = mediaAssetRepository.findTop200ByOrderByCreatedAtDesc();
        Set<UUID> lessonIds = assets.stream()
                .map(MediaAsset::getLessonId)
                .filter(Objects::nonNull)
                .collect(Collectors.toCollection(HashSet::new));
        // Một truy vấn cho mọi bài học thay vì mỗi tệp một truy vấn.
        Map<UUID, String> titles = lessonRepository.findAllById(lessonIds).stream()
                .collect(Collectors.toMap(Lesson::getId, Lesson::getTitle));
        return assets.stream()
                .map(a -> toItem(a, a.getLessonId() == null ? null : titles.get(a.getLessonId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MediaDto.LessonOption> lessonOptions() {
        return lessonRepository.findAllWithSubjectAndGradeOrdered().stream()
                .map(l -> new MediaDto.LessonOption(
                        l.getId(),
                        l.getTitle(),
                        l.getSubject().getName(),
                        l.getSubject().getGrade().getName(),
                        l.isPublished(),
                        l.getVideoUrl() != null && !l.getVideoUrl().isBlank()))
                .toList();
    }

    private Lesson attach(MediaAsset asset, UUID lessonId, Integer durationSeconds) {
        if (!UploadPolicy.MediaCategory.VIDEO.name().equals(asset.getCategory())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ gắn được tệp video vào bài học.");
        }
        Lesson lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy bài học."));

        Integer duration = positiveOrNull(durationSeconds);
        if (duration != null) asset.setDurationSeconds(duration);
        asset.setLessonId(lesson.getId());
        mediaAssetRepository.save(asset);

        lesson.setVideoUrl(asset.playbackUrl());
        if (asset.getDurationSeconds() != null) lesson.setVideoDurationSeconds(asset.getDurationSeconds());
        lessonRepository.save(lesson);

        // Danh sách bài học được cache: xóa để học sinh thấy video mới ngay.
        contentService.evictContentCaches();
        return lesson;
    }

    static void validateKey(String key, UploadPolicy.MediaCategory category) {
        if (!SAFE_KEY.matcher(key).matches() || key.contains("..") || key.contains("//")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "storageKey không hợp lệ.");
        }
        // Khóa do backend cấp luôn nằm trong thư mục theo loại tệp (videos/, images/, documents/).
        if (!("/" + key).contains("/" + category.getDirectory() + "/")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "storageKey không khớp với loại tệp.");
        }
    }

    private static Integer positiveOrNull(Integer value) {
        return value != null && value > 0 ? value : null;
    }

    private static MediaDto.AssetItem toItem(MediaAsset a, String lessonTitle) {
        return new MediaDto.AssetItem(
                a.getId(), a.getStorageKey(), a.getProvider(), a.getCategory(), a.getOriginalFilename(),
                a.getContentType(), a.getSizeBytes(), a.getUrl(), a.getHlsUrl(), a.getDurationSeconds(),
                a.getLessonId(), lessonTitle, a.getCreatedAt());
    }
}
