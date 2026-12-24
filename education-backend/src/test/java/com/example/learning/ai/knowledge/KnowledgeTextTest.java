package com.example.learning.ai.knowledge;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class KnowledgeTextTest {

    @Test
    void chunksLongTextWithOverlapAndCoversEverything() {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 200; i++) sb.append("Câu số ").append(i).append(" nói về phân số. ");
        String text = sb.toString();

        List<String> chunks = TextChunker.chunk(text, 1000, 150);

        assertTrue(chunks.size() > 1);
        chunks.forEach(c -> assertTrue(c.length() <= 1000));
        assertTrue(chunks.get(0).startsWith("Câu số 0 "));
        assertTrue(chunks.get(chunks.size() - 1).endsWith("Câu số 199 nói về phân số."));
        // Ranh giới cắt rơi vào cuối câu
        assertTrue(chunks.get(0).endsWith("."));
    }

    @Test
    void shortTextIsOneChunkAndEmptyIsNone() {
        assertEquals(List.of("Xin chào"), TextChunker.chunk("  Xin chào \r\n", 1000, 150));
        assertTrue(TextChunker.chunk("   ", 1000, 150).isEmpty());
    }

    @Test
    void vectorRoundTripAndCosine() {
        float[] v = {0.5f, -1.25f, 3f};
        assertArrayEquals(v, VectorCodec.decode(VectorCodec.encode(v)));
        assertEquals(1.0, VectorCodec.cosine(v, v), 1e-6);
        assertEquals(0.0, VectorCodec.cosine(new float[]{1, 0}, new float[]{0, 1}), 1e-6);
    }

    @Test
    void extractsUtf8TextWithBom() {
        byte[] body = "Phân số là một phần của đơn vị, gồm tử số và mẫu số.".getBytes(StandardCharsets.UTF_8);
        byte[] withBom = new byte[body.length + 3];
        withBom[0] = (byte) 0xEF;
        withBom[1] = (byte) 0xBB;
        withBom[2] = (byte) 0xBF;
        System.arraycopy(body, 0, withBom, 3, body.length);

        assertEquals("Phân số là một phần của đơn vị, gồm tử số và mẫu số.", DocumentTextExtractor.extract("bai.md", withBom));
    }

    @Test
    void rejectsNonUtf8UnsupportedAndFakePdf() {
        byte[] latin1 = "Ph\u00e2n s\u1ed1 kh\u00f4ng ph\u1ea3i UTF-8 ....".getBytes(StandardCharsets.ISO_8859_1);
        assertThrows(IllegalArgumentException.class, () -> DocumentTextExtractor.extract("a.txt", new byte[]{(byte) 0xC3, (byte) 0x28, 'a', 'b'}));
        assertThrows(IllegalArgumentException.class, () -> DocumentTextExtractor.extract("a.docx", latin1));
        assertThrows(IllegalArgumentException.class, () -> DocumentTextExtractor.extract("a.pdf", "not a pdf at all, just text".getBytes()));
        assertFalse(DocumentTextExtractor.isSupported("virus.exe"));
        assertTrue(DocumentTextExtractor.isSupported("SGK.PDF"));
    }

    @Test
    void extractsTextFromPdf() throws Exception {
        byte[] pdf;
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                cs.newLineAtOffset(72, 700);
                cs.showText("Fractions: numerator over denominator.");
                cs.endText();
            }
            doc.save(out);
            pdf = out.toByteArray();
        }

        assertTrue(DocumentTextExtractor.extract("toan.pdf", pdf).contains("numerator over denominator"));
    }
}
