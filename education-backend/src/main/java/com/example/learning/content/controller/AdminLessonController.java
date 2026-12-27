package com.example.learning.content.controller;

import com.example.learning.academics.entity.Subject;
import com.example.learning.academics.repository.SubjectRepository;
import com.example.learning.audit.service.AuditService;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import com.example.learning.content.service.ContentService;
import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.security.ClientIp;
import com.example.learning.platform.security.UserPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.NOT_FOUND;

/**
 * Quản lý bài giảng cho tab "Bài học & khóa học" của trang quản trị.
 * Mọi thao tác ghi đều được ghi nhật ký kiểm toán và xóa cache nội dung.
 */
@RestController
@RequestMapping("/api/v1/admin/lessons")
@PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
@RequiredArgsConstructor
public class AdminLessonController {

    private final LessonRepository lessons;
    private final SubjectRepository subjects;
    private final ContentService contentService;
    private final AuditService auditService;

    public record LessonInput(
            @NotNull UUID subjectId,
            @NotBlank @Size(max = 200) String title,
            @Size(max = 1000) String videoUrl,
            @Min(0) @Max(86_400) int durationSeconds,
            boolean published) {}

    public record PublicationInput(boolean published) {}

    public record LessonUpdate(
            @NotNull UUID subjectId,
            @NotBlank @Size(max = 200) String title,
            @Size(max = 2000) String description,
            @Size(max = 1000) String videoUrl,
            @Min(0) @Max(86_400) int durationSeconds,
            @Min(0) @Max(10_000) int displayOrder) {}

    public record LessonView(UUID id, UUID subjectId, String subject, String grade,
                             String title, String description, String videoUrl, int durationSeconds,
                             int displayOrder, boolean published) {
        static LessonView from(Lesson lesson) {
            return new LessonView(lesson.getId(), lesson.getSubject().getId(),
                    lesson.getSubject().getName(), lesson.getSubject().getGrade().getName(),
                    lesson.getTitle(), lesson.getDescription(), lesson.getVideoUrl(), lesson.getVideoDurationSeconds(),
                    lesson.getDisplayOrder(), lesson.isPublished());
        }
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<List<LessonView>>> list() {
        return ResponseEntity.ok(ApiResponse.success(
                lessons.findAllWithSubjectAndGradeOrdered().stream().map(LessonView::from).toList()));
    }

    @PostMapping
    @Transactional
    public ResponseEntity<ApiResponse<LessonView>> create(@Valid @RequestBody LessonInput input,
                                                          @AuthenticationPrincipal UserPrincipal principal) {
        Subject subject = subjects.findById(input.subjectId())
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy môn học"));
        String videoUrl = normalizeVideoUrl(input.videoUrl());
        Lesson lesson = Lesson.builder()
                .subject(subject)
                .title(input.title().trim())
                .videoUrl(videoUrl)
                .videoDurationSeconds(input.durationSeconds())
                .displayOrder(lessons.findMaxDisplayOrderBySubjectId(subject.getId()) + 1)
                .published(input.published())
                .build();
        Lesson saved = lessons.save(lesson);
        contentService.evictContentCaches();
        audit(principal, "CREATE_LESSON", saved.getId(),
                "Tạo bài giảng \"" + saved.getTitle() + "\" (" + (saved.isPublished() ? "đã xuất bản" : "bản nháp") + ")");
        return ResponseEntity.ok(ApiResponse.success(LessonView.from(saved)));
    }

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<ApiResponse<LessonView>> update(@PathVariable UUID id,
                                                          @Valid @RequestBody LessonUpdate input,
                                                          @AuthenticationPrincipal UserPrincipal principal) {
        Lesson lesson = lessons.findWithSubjectAndGradeById(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy bài giảng"));
        if (!lesson.getSubject().getId().equals(input.subjectId())) {
            lesson.setSubject(subjects.findById(input.subjectId())
                    .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy môn học")));
        }
        lesson.setTitle(input.title().trim());
        lesson.setDescription(input.description() == null || input.description().isBlank() ? null : input.description().trim());
        lesson.setVideoUrl(normalizeVideoUrl(input.videoUrl()));
        lesson.setVideoDurationSeconds(input.durationSeconds());
        lesson.setDisplayOrder(input.displayOrder());
        Lesson saved = lessons.save(lesson);
        contentService.evictContentCaches();
        audit(principal, "UPDATE_LESSON", id, "Sửa bài giảng \"" + saved.getTitle() + "\"");
        return ResponseEntity.ok(ApiResponse.success(LessonView.from(saved)));
    }

    @PatchMapping("/{id}/publication")
    @Transactional
    public ResponseEntity<ApiResponse<LessonView>> setPublication(@PathVariable UUID id,
                                                                  @RequestBody PublicationInput input,
                                                                  @AuthenticationPrincipal UserPrincipal principal) {
        Lesson lesson = lessons.findWithSubjectAndGradeById(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy bài giảng"));
        lesson.setPublished(input.published());
        Lesson saved = lessons.save(lesson);
        contentService.evictContentCaches();
        audit(principal, input.published() ? "PUBLISH_LESSON" : "UNPUBLISH_LESSON", id,
                (input.published() ? "Xuất bản" : "Gỡ xuất bản") + " bài giảng \"" + saved.getTitle() + "\"");
        return ResponseEntity.ok(ApiResponse.success(LessonView.from(saved)));
    }

    /** Xóa bài giảng; tiến độ học và câu hỏi quiz của bài bị xóa theo (ON DELETE CASCADE). */
    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<ApiResponse<String>> delete(@PathVariable UUID id,
                                                      @AuthenticationPrincipal UserPrincipal principal) {
        Lesson lesson = lessons.findById(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy bài giảng"));
        String title = lesson.getTitle();
        lessons.delete(lesson);
        contentService.evictContentCaches();
        audit(principal, "DELETE_LESSON", id, "Xóa bài giảng \"" + title + "\"");
        return ResponseEntity.ok(ApiResponse.success("Đã xóa bài giảng"));
    }

    static String normalizeVideoUrl(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String url = raw.trim();
        String lower = url.toLowerCase(java.util.Locale.ROOT);
        if (!lower.startsWith("https://") && !lower.startsWith("http://")) {
            throw new ResponseStatusException(BAD_REQUEST, "URL video phải bắt đầu bằng http:// hoặc https://");
        }
        return url;
    }

    private void audit(UserPrincipal principal, String action, UUID lessonId, String details) {
        if (principal == null) return;
        auditService.logAction(principal.getId(), action, "LESSON", lessonId.toString(), details, ClientIp.current());
    }
}
