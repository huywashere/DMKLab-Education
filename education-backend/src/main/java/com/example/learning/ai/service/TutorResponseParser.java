package com.example.learning.ai.service;

import com.example.learning.ai.dto.AiChatDto;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Đọc JSON do model trả về thành {@link TutorOutput}, kiểm tra và cắt bớt từng trường.
 * Nếu model không trả JSON hợp lệ thì dùng nguyên văn làm câu trả lời.
 */
final class TutorResponseParser {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final int MAX_REPLY = 4000;
    // Lời giải chi tiết (chế độ SOLVE) có thể cần nhiều bước hơn gợi ý.
    private static final int MAX_HINTS = 8;
    private static final int MAX_FIELD = 600;
    static final java.util.regex.Pattern ANSWER_LINE = java.util.regex.Pattern.compile("(?imu)^\\s*\\**đáp án\\**\\s*:\\s*\\**\\s*(.+)$");

    private static String stripAnswerLabel(String s) {
        return s.replaceFirst("(?iu)^\\s*đáp án\\s*:\\s*", "").trim();
    }

    private TutorResponseParser() {
    }

    static TutorOutput parse(String raw, int sourceCount) {
        TutorOutput out = new TutorOutput();
        JsonNode root = readJson(raw);
        if (root == null || !root.isObject()) {
            out.reply = truncate(raw.trim(), MAX_REPLY);
            return out;
        }

        out.reply = truncate(text(root.get("reply")), MAX_REPLY);
        if (out.reply.isBlank()) {
            throw new IllegalArgumentException("Phản hồi của model thiếu trường reply");
        }

        JsonNode hints = root.get("stepByStepHints");
        if (hints != null && hints.isArray()) {
            for (JsonNode h : hints) {
                String s = truncate(text(h), MAX_FIELD);
                if (!s.isBlank() && out.stepByStepHints.size() < MAX_HINTS) out.stepByStepHints.add(s);
            }
        }

        // Đáp án: lấy từ trường finalAnswer, thiếu thì lấy dòng "Đáp án: ..." trong reply; có đáp án thì reply luôn có dòng đó.
        String finalAnswer = truncate(stripAnswerLabel(text(root.get("finalAnswer"))), 300);
        java.util.regex.Matcher line = ANSWER_LINE.matcher(out.reply);
        if (finalAnswer.isBlank() && line.find()) finalAnswer = truncate(line.group(1).trim(), 300);
        if (!finalAnswer.isBlank() && !"null".equalsIgnoreCase(finalAnswer)) {
            out.finalAnswer = finalAnswer;
            if (!ANSWER_LINE.matcher(out.reply).find()) out.reply = out.reply + "\nĐáp án: " + finalAnswer;
        }

        String misconception = truncate(text(root.get("misconceptionReason")), 1500);
        out.misconceptionReason = misconception.isBlank() ? null : misconception;

        out.interactiveQuiz = parseQuiz(root.get("interactiveQuiz"));

        JsonNode used = root.get("usedSources");
        if (used != null && used.isArray()) {
            out.usedSources = new ArrayList<>();
            for (JsonNode n : used) {
                if (n.canConvertToInt()) {
                    int idx = n.asInt();
                    if (idx >= 1 && idx <= sourceCount && !out.usedSources.contains(idx)) out.usedSources.add(idx);
                }
            }
        }
        return out;
    }

    /** Câu hỏi trắc nghiệm chỉ được giữ khi có 2-6 phương án và đáp án đúng nằm trong các phương án. */
    static AiChatDto.InteractiveQuizDto parseQuiz(JsonNode q) {
        if (q == null || !q.isObject()) return null;
        String question = truncate(text(q.get("question")), 1000);
        JsonNode opts = q.get("options");
        if (question.isBlank() || opts == null || !opts.isArray()) return null;
        List<String> options = new ArrayList<>();
        for (JsonNode o : opts) {
            String s = truncate(text(o), 300);
            if (!s.isBlank()) options.add(s);
        }
        if (options.size() < 2 || options.size() > 6) return null;

        String answer = resolveAnswer(text(q.get("correctAnswer")), options);
        if (answer == null) return null;

        return AiChatDto.InteractiveQuizDto.builder()
                .id("quiz-" + UUID.randomUUID())
                .question(question)
                .options(options)
                .correctAnswer(answer)
                .explanation(truncate(text(q.get("explanation")), 1500))
                .points(10)
                .build();
    }

    /** Khớp đáp án: chép đúng một phương án, hoặc chỉ ghi chữ cái "B" / "B." / "b)". */
    static String resolveAnswer(String answer, List<String> options) {
        String a = answer.trim();
        if (a.isEmpty()) return null;
        for (String o : options) {
            if (o.equalsIgnoreCase(a)) return o;
        }
        String letter = a.replaceAll("[^A-Za-z]", "");
        if (letter.length() == 1) {
            String L = letter.toUpperCase(Locale.ROOT);
            for (String o : options) {
                String head = o.trim().toUpperCase(Locale.ROOT);
                if (head.startsWith(L + ".") || head.startsWith(L + ")") || head.startsWith(L + ":")) return o;
            }
        }
        for (String o : options) {
            String body = o.replaceFirst("^[A-Za-z][.):]\\s*", "");
            if (body.equalsIgnoreCase(a.replaceFirst("^[A-Za-z][.):]\\s*", ""))) return o;
        }
        return null;
    }

    private static JsonNode readJson(String raw) {
        if (raw == null) return null;
        String s = raw.trim();
        // Bỏ khung ```json ... ``` nếu model lỡ thêm vào
        if (s.startsWith("```")) {
            s = s.replaceFirst("^```(?:json)?\\s*", "").replaceFirst("\\s*```$", "");
        }
        try {
            return MAPPER.readTree(s);
        } catch (Exception e) {
            return null;
        }
    }

    private static String text(JsonNode n) {
        return n == null || n.isNull() ? "" : n.asText("").trim();
    }

    private static String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max) + "…";
    }
}
