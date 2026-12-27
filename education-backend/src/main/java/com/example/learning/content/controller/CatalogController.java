package com.example.learning.content.controller;

import com.example.learning.content.dto.LessonSummary;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import com.example.learning.platform.api.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

/**
 * Danh mục bài học công khai cho học sinh: tìm kiếm, bài mới, chi tiết bài kèm danh sách bài cùng môn.
 * Chỉ trả bài đã xuất bản.
 */
@RestController
@RequestMapping("/api/v1/catalog")
@RequiredArgsConstructor
@Tag(name = "Catalog", description = "Danh mục bài học cho học sinh")
@Transactional(readOnly = true)
public class CatalogController {

    static final int MAX_QUERY_LENGTH = 100;

    /** Chữ có dấu tiếng Việt (thường và hoa) và chữ không dấu tương ứng, cho translate() trong SQL. */
    static final String VI_ACCENTED = "àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ"
            + "ÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ";
    static final String VI_PLAIN = VI_ACCENTED.codePoints()
            .mapToObj(c -> foldVietnamese(Character.toString(c)))
            .collect(java.util.stream.Collectors.joining());

    /** Bỏ dấu và viết thường: "Toán Lớp 6" → "toan lop 6". */
    static String foldVietnamese(String s) {
        return java.text.Normalizer.normalize(s, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replace('đ', 'd').replace('Đ', 'd')
                .toLowerCase(java.util.Locale.ROOT);
    }

    private final LessonRepository lessonRepository;

    @GetMapping("/lessons/search")
    @Operation(summary = "Tìm bài học đã xuất bản theo tiêu đề")
    public ResponseEntity<ApiResponse<List<LessonSummary>>> search(
            @RequestParam(name = "q", defaultValue = "") String q,
            @RequestParam(name = "limit", defaultValue = "8") int limit) {
        String term = foldVietnamese(q.trim());
        if (term.length() < 2) {
            return ResponseEntity.ok(ApiResponse.success(List.of()));
        }
        if (term.length() > MAX_QUERY_LENGTH) term = term.substring(0, MAX_QUERY_LENGTH);
        String escaped = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        int size = Math.min(Math.max(limit, 1), 20);
        List<LessonSummary> result = lessonRepository
                .searchPublished("%" + escaped + "%", VI_ACCENTED, VI_PLAIN, PageRequest.of(0, size))
                .stream().map(LessonSummary::from).toList();
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    @GetMapping("/lessons/featured")
    @Operation(summary = "Bài học mới xuất bản")
    public ResponseEntity<ApiResponse<List<LessonSummary>>> featured(
            @RequestParam(name = "limit", defaultValue = "12") int limit) {
        int size = Math.min(Math.max(limit, 1), 24);
        List<LessonSummary> result = lessonRepository.findLatestPublished(PageRequest.of(0, size))
                .stream().map(LessonSummary::from).toList();
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(2, TimeUnit.MINUTES).cachePublic())
                .body(ApiResponse.success(result));
    }

    @GetMapping("/lessons/{lessonId}")
    @Operation(summary = "Chi tiết bài học kèm danh sách bài cùng môn")
    public ResponseEntity<ApiResponse<Map<String, Object>>> lesson(@PathVariable UUID lessonId) {
        Lesson lesson = lessonRepository.findWithSubjectAndGradeById(lessonId)
                .filter(Lesson::isPublished)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy bài học"));
        List<LessonSummary> playlist = lessonRepository
                .findPublishedBySubjectWithGrade(lesson.getSubject().getId())
                .stream().map(LessonSummary::from).toList();
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(1, TimeUnit.MINUTES).cachePublic())
                .body(ApiResponse.success(Map.of("lesson", LessonSummary.from(lesson), "playlist", playlist)));
    }
}
