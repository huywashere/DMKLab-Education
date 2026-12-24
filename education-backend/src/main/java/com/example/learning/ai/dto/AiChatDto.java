package com.example.learning.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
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

        @Pattern(regexp = "(?i)SOCRATIC|GRADE_ADAPTED|PRACTICE|ERROR_DIAGNOSIS|CITE_LESSON",
                message = "Chế độ phải là SOCRATIC, GRADE_ADAPTED, PRACTICE, ERROR_DIAGNOSIS hoặc CITE_LESSON")
        private String mode;

        @Min(value = 1, message = "Khối lớp phải từ 1 đến 12")
        @Max(value = 12, message = "Khối lớp phải từ 1 đến 12")
        private Integer gradeLevel;

        @Size(max = MAX_MESSAGE_LENGTH, message = "Câu trả lời tối đa " + MAX_MESSAGE_LENGTH + " ký tự")
        private String studentAnswer;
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
