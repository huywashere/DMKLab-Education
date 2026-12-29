package com.example.learning.platform.library;

import com.example.learning.platform.library.DocumentLibraryController.Book;
import com.example.learning.platform.library.DocumentLibraryController.CatalogEntry;
import com.example.learning.platform.library.DocumentLibraryController.KnowledgeInfo;
import com.example.learning.platform.storage.CloudinaryDocumentSource.StoredDocument;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class DocumentLibraryControllerTest {

    private static final List<CatalogEntry> CATALOG = List.of(
            new CatalogEntry(1, 2, "Hoá học 10", "Sách giáo khoa", "Hoá học", 10),
            new CatalogEntry(3, 3, "Science Focus 1", "Sách khoa học tiếng Anh", "Khoa học tự nhiên", 7));

    private static StoredDocument pdf(String id) {
        return new StoredDocument("image/" + id, "image", id, "pdf", id.substring(id.lastIndexOf('/') + 1) + ".pdf", 1000,
                "https://res.cloudinary.com/demo/image/upload/v1/" + id + ".pdf");
    }

    @Test
    void groupsCatalogPartsIntoOneBookInPartOrderWithCategoryAndCover() {
        List<Book> books = DocumentLibraryController.build(
                List.of(pdf("dmklab-doc-0003"), pdf("dmklab-doc-0002"), pdf("dmklab-doc-0001"), pdf("part-004")),
                CATALOG,
                Map.of("image/dmklab-doc-0002", new KnowledgeInfo("dmklab-doc-0002.pdf", "dmklab-doc-0002.pdf", 500, "Cấu  tạo\nnguyên tử")),
                Map.of(), "demo");

        assertEquals(List.of("Hoá học 10", "Science Focus 1", "part 004"), books.stream().map(Book::title).toList(),
                "SGK trước, sách tiếng Anh sau, tài liệu ngoài danh mục cuối");
        Book hoa = books.get(0);
        assertEquals(List.of("dmklab-doc-0001", "dmklab-doc-0002"), hoa.parts().stream().map(DocumentLibraryController.Part::id).toList());
        assertEquals("Sách giáo khoa", hoa.category());
        assertEquals(10, hoa.grade());
        assertEquals(2000, hoa.bytes());
        assertTrue(hoa.readByTutor());
        assertEquals("Cấu tạo nguyên tử", hoa.preview());
        assertEquals("https://res.cloudinary.com/demo/image/upload/pg_1,w_320,c_limit,f_jpg,q_auto/dmklab-doc-0001.jpg", hoa.coverUrl());
        assertEquals(DocumentLibraryController.OTHER, books.get(2).category());
        assertFalse(books.get(1).readByTutor());
    }

    @Test
    void uploadsOutsideTheCatalogKeepTheirOriginalNameAndWordIsMarked() {
        String pdfId = "dmklab/documents/0b6f8a52-1c2d-4e5f-8a9b-0c1d2e3f4a5b_Toan_10";
        String docxId = "dmklab/documents/1b6f8a52-1c2d-4e5f-8a9b-0c1d2e3f4a5b_giao_an.docx";
        var word = new StoredDocument("raw/" + docxId, "raw", docxId, "", "1b6f8a52-1c2d-4e5f-8a9b-0c1d2e3f4a5b_giao_an.docx", 10, "https://x/a.docx");
        List<Book> books = DocumentLibraryController.build(List.of(pdf(pdfId), word), CATALOG, Map.of(),
                Map.of("image/upload/" + pdfId + ".pdf", "Toán 10 - Tập 1.pdf"), "demo");

        assertEquals(List.of("Toán 10 - Tập 1", "giao an"), books.stream().map(Book::title).toList());
        assertEquals("docx", books.get(1).parts().get(0).format());
        assertNull(books.get(1).coverUrl());
    }

    @Test
    void realCatalogCoversEveryNumberedFileOnceWithAKnownCategory() throws Exception {
        List<CatalogEntry> real = DocumentLibraryController.loadCatalog(new ObjectMapper());
        int[] seen = new int[290];
        for (CatalogEntry e : real) {
            assertTrue(List.of("Sách giáo khoa", "Chuyên đề học tập", "Sách khoa học tiếng Anh").contains(e.category()), e.title());
            for (int n = e.from(); n <= e.to(); n++) seen[n]++;
        }
        for (int n = 1; n <= 289; n++) assertEquals(1, seen[n], "dmklab-doc-" + n);
    }

    @Test
    void previewIsCutAtAWord() {
        String longText = "Chủ đề rèn nếp sống ".repeat(30);
        assertTrue(DocumentLibraryController.preview(longText).endsWith("…"));
        assertTrue(DocumentLibraryController.preview(longText).length() <= 221);
        assertEquals("a b", DocumentLibraryController.preview("  a \n b "));
    }
}
