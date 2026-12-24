package com.example.learning.content.controller;

import com.example.learning.academics.entity.Subject;
import com.example.learning.academics.repository.SubjectRepository;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import com.example.learning.content.service.ContentService;
import com.example.learning.platform.api.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

import static org.springframework.http.HttpStatus.NOT_FOUND;

@RestController
@RequestMapping("/api/v1/admin/lessons")
@RequiredArgsConstructor
public class AdminLessonController {
    private final LessonRepository lessons;
    private final SubjectRepository subjects;
    private final ContentService contentService;

    public record LessonInput(@NotNull UUID subjectId, @NotBlank @Size(max = 200) String title,
                              String videoUrl, int durationSeconds, boolean published) {}

    public record LessonView(UUID id, UUID subjectId, String subject, String grade,
                             String title, String videoUrl, int durationSeconds, boolean published) {
        static LessonView from(Lesson lesson) {
            return new LessonView(lesson.getId(), lesson.getSubject().getId(),
                    lesson.getSubject().getName(), lesson.getSubject().getGrade().getName(),
                    lesson.getTitle(), lesson.getVideoUrl(), lesson.getVideoDurationSeconds(), lesson.isPublished());
        }
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<List<LessonView>>> list() {
        return ResponseEntity.ok(ApiResponse.success(lessons.findAll().stream().map(LessonView::from).toList()));
    }

    @PostMapping
    @Transactional
    public ResponseEntity<ApiResponse<LessonView>> create(@Valid @RequestBody LessonInput input) {
        Subject subject = subjects.findById(input.subjectId()).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy môn học"));
        Lesson lesson = Lesson.builder()
                .subject(subject).title(input.title().trim()).videoUrl(input.videoUrl())
                .videoDurationSeconds(Math.max(0, input.durationSeconds()))
                .displayOrder((int) lessons.count() + 1).published(input.published()).build();
        LessonView result = LessonView.from(lessons.save(lesson));
        contentService.evictContentCaches();
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    @PatchMapping("/{id}/publication")
    @Transactional
    public ResponseEntity<ApiResponse<LessonView>> setPublication(@PathVariable UUID id, @RequestBody PublicationInput input) {
        Lesson lesson = lessons.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy bài giảng"));
        lesson.setPublished(input.published());
        LessonView result = LessonView.from(lessons.save(lesson));
        contentService.evictContentCaches();
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    public record PublicationInput(boolean published) {}

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<ApiResponse<String>> delete(@PathVariable UUID id) {
        Lesson lesson = lessons.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy bài giảng"));
        lessons.delete(lesson);
        contentService.evictContentCaches();
        return ResponseEntity.ok(ApiResponse.success("Đã xóa bài giảng"));
    }
}
