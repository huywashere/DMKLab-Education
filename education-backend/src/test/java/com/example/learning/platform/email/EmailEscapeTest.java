package com.example.learning.platform.email;

import com.example.learning.content.entity.QuizQuestion;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class EmailEscapeTest {

    @Test
    void userTextCannotInjectLinksButKeepsVietnamese() {
        assertEquals("&lt;a href=&quot;https://evil.example&quot;&gt;Bấm vào đây&lt;/a&gt;",
                EmailService.esc("<a href=\"https://evil.example\">Bấm vào đây</a>"));
        assertEquals("", EmailService.esc(null));
    }

    @Test
    void quizJsonDoesNotRevealAnswer() throws Exception {
        String json = new ObjectMapper().writeValueAsString(
                QuizQuestion.builder().question("1 + 1 = ?").optionA("1").optionB("2").correctAnswer("B").explanation("Vì 1 + 1 = 2").build());
        assertTrue(json.contains("optionB"));
        assertFalse(json.contains("correctAnswer"));
        assertFalse(json.contains("explanation"));
    }
}
