package com.example.learning.content.controller;

import com.example.learning.content.entity.QuizQuestion;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;

class AdminQuizInputTest {

    @Test
    void quizAnswerMustPointToFilledOption() {
        QuizQuestion q = new QuizQuestion();
        assertThrows(ResponseStatusException.class, () -> AdminQuizController.apply(q,
                new AdminQuizController.QuizInput("Câu?", "A1", "B1", " ", null, "C", null, null), 1));
        assertThrows(ResponseStatusException.class, () -> AdminQuizController.apply(q,
                new AdminQuizController.QuizInput("Câu?", "A1", "B1", null, "D1", "A", null, null), 1));

        AdminQuizController.apply(q, new AdminQuizController.QuizInput(" Câu? ", "A1", "B1", "C1", "", "c", " ", null), 3);
        assertEquals("Câu?", q.getQuestion());
        assertEquals("C", q.getCorrectAnswer());
        assertNull(q.getOptionD());
        assertNull(q.getExplanation());
        assertEquals(3, q.getDisplayOrder());
    }
}
