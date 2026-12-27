package com.example.learning.ai.knowledge;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/** Trích văn bản từ tài liệu tải lên: PDF (có lớp chữ), .txt, .md. */
public final class DocumentTextExtractor {

    private static final int MAX_PDF_PAGES = 300;

    /** Tệp đọc được nhưng không có lớp chữ (PDF ảnh scan): có thể OCR. */
    public static class NoTextException extends IllegalArgumentException {
        NoTextException() {
            super("Không trích được nội dung chữ từ tài liệu (PDF scan ảnh cần OCR trước khi nạp).");
        }
    }

    private DocumentTextExtractor() {
    }

    public static boolean isSupported(String filename) {
        String ext = extension(filename);
        return ext.equals("pdf") || ext.equals("txt") || ext.equals("md");
    }

    /**
     * @throws IllegalArgumentException khi định dạng không hỗ trợ, nội dung sai định dạng hoặc không có chữ
     */
    public static String extract(String filename, byte[] bytes) {
        if (bytes == null || bytes.length == 0) {
            throw new IllegalArgumentException("Tệp rỗng.");
        }
        String ext = extension(filename);
        String text = switch (ext) {
            case "pdf" -> extractPdf(bytes);
            case "txt", "md" -> decodeUtf8(bytes);
            default -> throw new IllegalArgumentException("Chỉ hỗ trợ tài liệu .pdf, .txt hoặc .md.");
        };
        return requireText(text);
    }

    /** Chuẩn hoá; ít hơn 20 ký tự coi như không có chữ. */
    static String requireText(String text) {
        String normalized = TextChunker.normalize(text);
        if (normalized.length() < 20) throw new NoTextException();
        return normalized;
    }

    private static String extractPdf(byte[] bytes) {
        // Magic bytes "%PDF"
        if (bytes.length < 5 || bytes[0] != '%' || bytes[1] != 'P' || bytes[2] != 'D' || bytes[3] != 'F') {
            throw new IllegalArgumentException("Tệp không phải PDF hợp lệ.");
        }
        try (PDDocument doc = Loader.loadPDF(bytes)) {
            if (doc.isEncrypted()) {
                throw new IllegalArgumentException("PDF đang bị khóa mật khẩu.");
            }
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            stripper.setEndPage(Math.min(doc.getNumberOfPages(), MAX_PDF_PAGES));
            return stripper.getText(doc);
        } catch (IOException e) {
            throw new IllegalArgumentException("Không đọc được tệp PDF.");
        }
    }

    private static String decodeUtf8(byte[] bytes) {
        int offset = (bytes.length >= 3 && (bytes[0] & 0xFF) == 0xEF && (bytes[1] & 0xFF) == 0xBB && (bytes[2] & 0xFF) == 0xBF) ? 3 : 0;
        try {
            return StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(bytes, offset, bytes.length - offset))
                    .toString();
        } catch (CharacterCodingException e) {
            throw new IllegalArgumentException("Tệp văn bản phải được lưu dạng UTF-8.");
        }
    }

    static String extension(String filename) {
        if (filename == null) return "";
        int dot = filename.lastIndexOf('.');
        return dot < 0 ? "" : filename.substring(dot + 1).toLowerCase(Locale.ROOT).trim();
    }
}
