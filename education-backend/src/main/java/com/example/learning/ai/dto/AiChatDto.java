package com.example.learning.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public class AiChatDto {

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ChatRequest {
        public static final int MAX_MESSAGE_LENGTH = 2000;

        @NotBlank(message = "Nội dung câu hỏi không được để trống")
        @Size(max = MAX_MESSAGE_LENGTH, message = "Câu hỏi tối đa " + MAX_MESSAGE_LENGTH + " ký tự")
        private String message;

        private UUID sessionId;

        /** Bài học đang xem (nếu có): dùng làm chủ đề và để tìm tài liệu đúng bài/môn. */
        private UUID lessonId;

        // Dùng làm tiêu đề phiên chat (cột chat_sessions.title có độ dài 150)
        @Size(max = 150, message = "Tiêu đề bài học tối đa 150 ký tự")
        private String contextLessonTitle;

        @Size(max = 100, message = "Tên môn học tối đa 100 ký tự")
        private String contextSubject;

        @Pattern(regexp = "(?i)SOCRATIC|SOLVE|GRADE_ADAPTED|PRACTICE|ERROR_DIAGNOSIS|CITE_LESSON",
                message = "Chế độ phải là SOCRATIC, SOLVE, GRADE_ADAPTED, PRACTICE, ERROR_DIAGNOSIS hoặc CITE_LESSON")
        private String mode;

        @Min(value = 1, message = "Khối lớp phải từ 1 đến 12")
        @Max(value = 12, message = "Khối lớp phải từ 1 đến 12")
        private Integer gradeLevel;

        @Size(max = MAX_MESSAGE_LENGTH, message = "Câu trả lời tối đa " + MAX_MESSAGE_LENGTH + " ký tự")
        private String studentAnswer;

        /** Model học sinh chọn (tên trong GET /ai/models). Trống hoặc "auto" = tự chọn theo tầng. */
        @Pattern(regexp = "[a-z0-9_-]{1,30}", message = "Tên model không hợp lệ")
        private String preferredModel;

        public static final int MAX_IMAGE_DATA_URL = 3_000_000;

        /** Ảnh đề bài dạng data URL PNG/JPEG/WEBP, tối đa khoảng 2 MB. */
        @Size(max = MAX_IMAGE_DATA_URL, message = "Ảnh quá lớn, tối đa khoảng 2 MB")
        @Pattern(regexp = "data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}", message = "Ảnh phải là PNG, JPEG hoặc WEBP")
        private String imageDataUrl;

        /** Chỉ dùng cho khách chưa đăng nhập (máy chủ không lưu phiên của khách): vài tin gần nhất để gia sư hiểu ngữ cảnh. */
        @Valid
        @Size(max = 10, message = "Lịch sử tối đa 10 tin")
        private List<HistoryItem> history;
    }

    public record HistoryItem(
            @Pattern(regexp = "user|assistant", message = "Vai trò phải là user hoặc assistant") String role,
            @NotBlank @Size(max = ChatRequest.MAX_MESSAGE_LENGTH) String content) {
    }

    /** Phiên học gần nhất của học sinh; sessionId null khi chưa hỏi lần nào. */
    public record LatestSession(UUID sessionId, List<MessageItem> messages) {
    }

    /** Một model học sinh có thể chọn. Không chứa khoá hay địa chỉ máy chủ. */
    public record ModelOption(String id, String model, boolean vision) {
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ChatResponse {
        private UUID sessionId;
        private String reply;
        // Frontend đọc trường "isSocraticHint"; nếu đặt tên field là isSocraticHint thì Jackson xuất "socraticHint".
        @JsonProperty("isSocraticHint")
        private boolean socraticHint;
        private int dailyQuotaRemaining;
        private Instant timestamp;
        private String mode;
        private Integer gradeLevel;
        private List<String> stepByStepHints;
        private InteractiveQuizDto interactiveQuiz;
        private List<CitationDto> citations;
        private String misconceptionReason;
        /** Kết quả cuối cùng của bài tập (chế độ giải bài), để giao diện hiện nổi bật. Reply cũng có dòng "Đáp án: ...". */
        private String finalAnswer;
        private String safetyWarning;
        /** "OPENAI" khi model thật trả lời, "FALLBACK" khi dùng bộ máy viết sẵn. */
        private String engine;
        private String model;
        /** Số đoạn tài liệu trong kho tri thức được tìm thấy cho câu hỏi này. */
        private int knowledgeSourcesFound;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class InteractiveQuizDto {
        private String id;
        private String question;
        private List<String> options;
        private String correctAnswer;
        private String explanation;
        private int points;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CitationDto {
        private String title;
        private String chapter;
        private String sourceBook;
        private String videoTime;
        private String targetUrl;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class MessageItem {
        private UUID id;
        private String senderRole;
        private String content;
        private Instant createdAt;
    }
}
