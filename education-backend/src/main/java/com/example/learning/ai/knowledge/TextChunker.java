package com.example.learning.ai.knowledge;

import java.util.ArrayList;
import java.util.List;

/**
 * Cắt văn bản thành các đoạn ~chunkSize ký tự, ưu tiên cắt ở ranh giới đoạn văn / câu,
 * các đoạn liền kề chồng lên nhau overlap ký tự để không mất ngữ cảnh ở chỗ cắt.
 */
public final class TextChunker {

    private TextChunker() {
    }

    public static String normalize(String text) {
        if (text == null) return "";
        return text.replace("\r\n", "\n").replace('\r', '\n')
                .replace('\u0000', ' ')
                .replaceAll("[\\t\\x0B\\f]+", " ")
                .replaceAll(" {2,}", " ")
                .replaceAll("\n{3,}", "\n\n")
                .trim();
    }

    public static List<String> chunk(String rawText, int chunkSize, int overlap) {
        String text = normalize(rawText);
        List<String> chunks = new ArrayList<>();
        if (text.isEmpty()) return chunks;
        int size = Math.max(200, chunkSize);
        int ov = Math.max(0, Math.min(overlap, size / 2));

        int start = 0;
        while (start < text.length()) {
            int end = Math.min(text.length(), start + size);
            if (end < text.length()) {
                int cut = lastBoundary(text, start + size / 2, end);
                if (cut > start) end = cut;
            }
            String piece = text.substring(start, end).trim();
            if (!piece.isEmpty()) chunks.add(piece);
            if (end >= text.length()) break;
            int next = end - ov;
            start = next > start ? next : end;
        }
        return chunks;
    }

    /** Vị trí cắt tốt nhất trong [from, to): sau "\n\n", rồi "\n", rồi dấu câu, rồi khoảng trắng. */
    private static int lastBoundary(String text, int from, int to) {
        for (String sep : new String[]{"\n\n", "\n", ". ", "? ", "! ", "; ", " "}) {
            int idx = text.lastIndexOf(sep, to - sep.length());
            if (idx >= from) return idx + sep.length();
        }
        return -1;
    }
}
