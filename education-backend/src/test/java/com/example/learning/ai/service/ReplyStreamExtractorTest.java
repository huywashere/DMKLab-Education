package com.example.learning.ai.service;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ReplyStreamExtractorTest {

    private static String run(String... chunks) {
        StringBuilder out = new StringBuilder();
        ReplyStreamExtractor x = new ReplyStreamExtractor(out::append);
        for (String c : chunks) x.accept(c);
        return out.toString();
    }

    @Test
    void decodesReplySplitAcrossChunksIncludingEscapes() {
        String json = "{\"mode\":\"SOLVE\", \"reply\" : \"Bước 1:\\nTính \\\"x\\\" \\u0111\\u00fang \\uD83D\\uDE00 nhé\",\"finalAnswer\":\"2\"}";
        String expected = "Bước 1:\nTính \"x\" đúng \uD83D\uDE00 nhé";
        // Mọi cách cắt đôi chuỗi đều cho cùng kết quả (chuỗi thoát và emoji bị cắt giữa chừng).
        for (int i = 0; i <= json.length(); i++) {
            assertEquals(expected, run(json.substring(0, i), json.substring(i)), "cắt tại " + i);
        }
        // Từng ký tự một.
        assertEquals(expected, run(json.chars().mapToObj(c -> String.valueOf((char) c)).toArray(String[]::new)));
    }

    @Test
    void neverEmitsHalfAnEmoji() {
        List<String> pieces = new java.util.ArrayList<>();
        ReplyStreamExtractor x = new ReplyStreamExtractor(pieces::add);
        x.accept("{\"reply\":\"a\uD83D");
        x.accept("\uDE00b\"}");
        assertEquals(List.of("a", "\uD83D\uDE00b"), pieces);
    }

    @Test
    void emitsNothingWhenThereIsNoReplyField() {
        assertEquals("", run("Xin chào em, đây không phải JSON"));
        assertEquals("", run("{\"stepByStepHints\":[\"reply\"]}"));
    }
}
