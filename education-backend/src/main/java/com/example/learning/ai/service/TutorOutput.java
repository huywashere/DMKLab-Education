package com.example.learning.ai.service;

import com.example.learning.ai.dto.AiChatDto;

import java.util.ArrayList;
import java.util.List;

/** Kết quả trả lời của gia sư (từ OpenAI hoặc bộ máy dự phòng). */
class TutorOutput {
    String reply;
    List<String> stepByStepHints = new ArrayList<>();
    AiChatDto.InteractiveQuizDto interactiveQuiz;
    List<AiChatDto.CitationDto> citations = new ArrayList<>();
    String misconceptionReason;
    /** Kết quả cuối cùng của bài tập (chế độ giải bài); null khi không phải bài tập. */
    String finalAnswer;
    /** Số thứ tự (1-based) các tài liệu tham khảo mà câu trả lời đã dùng; null = không rõ. */
    List<Integer> usedSources;
}
