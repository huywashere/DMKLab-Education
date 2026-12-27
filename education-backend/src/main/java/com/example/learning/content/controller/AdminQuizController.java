package com.example.learning.content.controller;

import com.example.learning.audit.service.AuditService;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.entity.QuizQuestion;
import com.example.learning.content.repository.LessonRepository;
import com.example.learning.content.repository.QuizRepository;
import com.example.learning.content.service.ContentService;
import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.security.ClientIp;
import com.example.learning.platform.security.UserPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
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
 * Soạn câu hỏi trắc nghiệm của một bài giảng. Khác với API công khai, ở đây trả kèm đáp án và lời giải
 * (QuizQuestion ẩn hai trường đó khi chuyển JSON, nên dùng QuizView riêng).
 */
@RestController
@RequestMapping("/api/v1/admin/lessons/{lessonId}/quiz")
@PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
@RequiredArgsConstructor
public class AdminQuizController {

    private final LessonRepository lessons;
    private final QuizRepository quizzes;
    private final ContentService contentService;
    private final AuditService auditService;

    public record QuizInput(
            @NotBlank @Size(max = 2000) String question,
            @NotBlank @Size(max = 500) String optionA,
            @NotBlank @Size(max = 500) String optionB,
            @Size(max = 500) String optionC,
            @Size(max = 500) String optionD,
            @NotBlank @Pattern(regexp = "[ABCDabcd]", message = "Đáp án đúng phải là A, B, C hoặc D") String correctAnswer,
            @Size(max = 2000) String explanation,
            @Min(0) @Max(1000) Integer displayOrder) {}

    public record QuizView(UUID id, String question, String optionA, String optionB, String optionC, String optionD,
                           String correctAnswer, String explanation, int displayOrder) {
        static QuizView from(QuizQuestion q) {
            return new QuizView(q.getId(), q.getQuestion(), q.getOptionA(), q.getOptionB(), q.getOptionC(), q.getOptionD(),
                    q.getCorrectAnswer(), q.getExplanation(), q.getDisplayOrder());
        }
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<List<QuizView>>> list(@PathVariable UUID lessonId) {
        requireLesson(lessonId);
        return ResponseEntity.ok(ApiResponse.success(
                quizzes.findByLessonIdOrderByDisplayOrderAsc(lessonId).stream().map(QuizView::from).toList()));
    }

    @PostMapping
    @Transactional
    public ResponseEntity<ApiResponse<QuizView>> create(@PathVariable UUID lessonId, @Valid @RequestBody QuizInput input,
                                                        @AuthenticationPrincipal UserPrincipal principal) {
        Lesson lesson = requireLesson(lessonId);
        List<QuizQuestion> existing = quizzes.findByLessonIdOrderByDisplayOrderAsc(lessonId);
        int nextOrder = existing.stream().mapToInt(QuizQuestion::getDisplayOrder).max().orElse(0) + 1;
        QuizQuestion q = QuizQuestion.builder().lesson(lesson).build();
        apply(q, input, input.displayOrder() != null ? input.displayOrder() : nextOrder);
        QuizQuestion saved = quizzes.save(q);
        contentService.evictContentCaches();
        audit(principal, "CREATE_QUIZ_QUESTION", saved.getId(), "Thêm câu hỏi vào bài \"" + lesson.getTitle() + "\"");
        return ResponseEntity.ok(ApiResponse.success(QuizView.from(saved)));
    }

    @PutMapping("/{questionId}")
    @Transactional
    public ResponseEntity<ApiResponse<QuizView>> update(@PathVariable UUID lessonId, @PathVariable UUID questionId,
                                                        @Valid @RequestBody QuizInput input,
                                                        @AuthenticationPrincipal UserPrincipal principal) {
        QuizQuestion q = requireQuestion(lessonId, questionId);
        apply(q, input, input.displayOrder() != null ? input.displayOrder() : q.getDisplayOrder());
        QuizQuestion saved = quizzes.save(q);
        contentService.evictContentCaches();
        audit(principal, "UPDATE_QUIZ_QUESTION", questionId, "Sửa câu hỏi trắc nghiệm");
        return ResponseEntity.ok(ApiResponse.success(QuizView.from(saved)));
    }

    @DeleteMapping("/{questionId}")
    @Transactional
    public ResponseEntity<ApiResponse<String>> delete(@PathVariable UUID lessonId, @PathVariable UUID questionId,
                                                      @AuthenticationPrincipal UserPrincipal principal) {
        quizzes.delete(requireQuestion(lessonId, questionId));
        contentService.evictContentCaches();
        audit(principal, "DELETE_QUIZ_QUESTION", questionId, "Xóa câu hỏi trắc nghiệm");
        return ResponseEntity.ok(ApiResponse.success("Đã xóa câu hỏi"));
    }

    /** Chép dữ liệu đã kiểm tra vào câu hỏi. Đáp án đúng phải trỏ tới một lựa chọn có nội dung. */
    static void apply(QuizQuestion q, QuizInput in, int displayOrder) {
        String c = blankToNull(in.optionC());
        String d = blankToNull(in.optionD());
        if (d != null && c == null) {
            throw new ResponseStatusException(BAD_REQUEST, "Điền lựa chọn C trước khi điền D");
        }
        String answer = in.correctAnswer().trim().toUpperCase(java.util.Locale.ROOT);
        if (("C".equals(answer) && c == null) || ("D".equals(answer) && d == null)) {
            throw new ResponseStatusException(BAD_REQUEST, "Đáp án đúng " + answer + " đang để trống");
        }
        q.setQuestion(in.question().trim());
        q.setOptionA(in.optionA().trim());
        q.setOptionB(in.optionB().trim());
        q.setOptionC(c);
        q.setOptionD(d);
        q.setCorrectAnswer(answer);
        q.setExplanation(blankToNull(in.explanation()));
        q.setDisplayOrder(displayOrder);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private Lesson requireLesson(UUID lessonId) {
        return lessons.findById(lessonId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy bài giảng"));
    }

    private QuizQuestion requireQuestion(UUID lessonId, UUID questionId) {
        QuizQuestion q = quizzes.findById(questionId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy câu hỏi"));
        if (!q.getLesson().getId().equals(lessonId)) {
            throw new ResponseStatusException(NOT_FOUND, "Không tìm thấy câu hỏi");
        }
        return q;
    }

    private void audit(UserPrincipal principal, String action, UUID id, String details) {
        if (principal == null) return;
        auditService.logAction(principal.getId(), action, "QUIZ_QUESTION", id.toString(), details, ClientIp.current());
    }
}
