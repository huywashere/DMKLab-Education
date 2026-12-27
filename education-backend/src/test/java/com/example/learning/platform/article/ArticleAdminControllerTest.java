package com.example.learning.platform.article;

import org.junit.jupiter.api.Test;

import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.*;

class ArticleAdminControllerTest {

    @Test
    void slugifyStripsVietnameseMarksAndPunctuation() {
        assertEquals("hoc-toan-lop-6-dai-so", ArticleAdminController.slugify("Học Toán lớp 6: Đại số!"));
        assertEquals("duong-di-uoc-mo", ArticleAdminController.slugify("  Đường đi — ước mơ  "));
        assertEquals("bai-viet", ArticleAdminController.slugify("!!! ???"));
        assertTrue(ArticleAdminController.slugify("a ".repeat(200)).length() <= 120);
        assertFalse(ArticleAdminController.slugify("a ".repeat(200)).endsWith("-"));
    }

    @Test
    void readMinutesRoundsUpAtTwoHundredWords() {
        assertEquals(1, ArticleAdminController.readMinutes(""));
        assertEquals(1, ArticleAdminController.readMinutes("một ".repeat(200)));
        assertEquals(2, ArticleAdminController.readMinutes("một ".repeat(201)));
    }

    @Test
    void coverUrlAcceptsHttpsAndLocalPathsOnly() throws Exception {
        var field = ArticleAdminController.class.getDeclaredField("COVER_URL");
        field.setAccessible(true);
        Pattern p = (Pattern) field.get(null);
        assertTrue(p.matcher("https://res.cloudinary.com/x/image.webp").matches());
        assertTrue(p.matcher("/img-web/background-hoc-tap-001.webp").matches());
        assertFalse(p.matcher("javascript:alert(1)").matches());
        assertFalse(p.matcher("http://example.com/a.png").matches());
        assertFalse(p.matcher("//evil.example/a.png").matches());
        assertFalse(p.matcher("data:image/png;base64,AAAA").matches());
    }
}
