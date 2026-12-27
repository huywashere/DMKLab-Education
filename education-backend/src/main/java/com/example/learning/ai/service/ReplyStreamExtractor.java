package com.example.learning.ai.service;

import java.util.function.Consumer;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Đọc dần JSON model đang viết ({"reply": "...", ...}) và đưa ra chữ của trường reply ngay khi có,
 * để học sinh thấy câu trả lời hiện dần. Gợi ý, đáp án, trắc nghiệm vẫn lấy từ JSON hoàn chỉnh khi model viết xong.
 * Model không trả JSON thì không đưa ra gì: câu trả lời hiện một lần ở cuối như trước.
 */
final class ReplyStreamExtractor {

    private static final Pattern REPLY_START = Pattern.compile("\"reply\"\\s*:\\s*\"");
    private static final int MAX_SEEK = 20_000;

    private enum State { SEEK, IN_REPLY, DONE }

    private final Consumer<String> out;
    private State state = State.SEEK;
    private final StringBuilder seek = new StringBuilder();
    /** Chuỗi thoát đang dở giữa hai đoạn: "\" hoặc "\\u12". */
    private final StringBuilder escape = new StringBuilder();
    /** Nửa đầu của ký tự ngoài BMP (emoji): giữ lại tới khi có nửa sau, không gửi nửa ký tự. */
    private char pendingHigh;

    ReplyStreamExtractor(Consumer<String> out) {
        this.out = out;
    }

    void accept(String chunk) {
        if (state == State.DONE || chunk == null || chunk.isEmpty()) return;
        String rest = chunk;
        if (state == State.SEEK) {
            seek.append(chunk);
            Matcher m = REPLY_START.matcher(seek);
            if (!m.find()) {
                if (seek.length() > MAX_SEEK) state = State.DONE;
                return;
            }
            rest = seek.substring(m.end());
            seek.setLength(0);
            state = State.IN_REPLY;
        }
        StringBuilder text = new StringBuilder();
        if (pendingHigh != 0) {
            text.append(pendingHigh);
            pendingHigh = 0;
        }
        for (int i = 0; i < rest.length() && state == State.IN_REPLY; i++) {
            char c = rest.charAt(i);
            if (!escape.isEmpty()) {
                escape.append(c);
                decodeEscape(text);
            } else if (c == '\\') {
                escape.append(c);
            } else if (c == '"') {
                state = State.DONE;
            } else {
                text.append(c);
            }
        }
        int n = text.length();
        if (n > 0 && Character.isHighSurrogate(text.charAt(n - 1))) {
            pendingHigh = text.charAt(n - 1);
            text.setLength(n - 1);
        }
        if (!text.isEmpty()) out.accept(text.toString());
    }

    private void decodeEscape(StringBuilder text) {
        char kind = escape.charAt(1);
        if (kind == 'u') {
            if (escape.length() < 6) return;
            try {
                text.append((char) Integer.parseInt(escape.substring(2, 6), 16));
            } catch (NumberFormatException ignored) {
                // JSON hỏng: bỏ qua ký tự này, bản cuối cùng vẫn lấy từ JSON hoàn chỉnh.
            }
        } else {
            text.append(switch (kind) {
                case 'n' -> '\n';
                case 't' -> '\t';
                case 'r' -> '\r';
                case 'b' -> '\b';
                case 'f' -> '\f';
                default -> kind; // \" \\ \/
            });
        }
        escape.setLength(0);
    }
}
