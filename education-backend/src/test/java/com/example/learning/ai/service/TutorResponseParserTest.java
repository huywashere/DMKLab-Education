package com.example.learning.ai.service;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class TutorResponseParserTest {

    @Test
    void appendsAnswerLineWhenModelOnlyFillsFinalAnswer() {
        TutorOutput out = TutorResponseParser.parse(
                "{\"reply\":\"Em quy đồng mẫu số rồi trừ tử số.\",\"finalAnswer\":\"Đáp án: 1/4\"}", 0);
        assertEquals("1/4", out.finalAnswer);
        assertEquals("Em quy đồng mẫu số rồi trừ tử số.\nĐáp án: 1/4", out.reply);
    }

    @Test
    void takesFinalAnswerFromReplyLineAndDoesNotDuplicateIt() {
        TutorOutput out = TutorResponseParser.parse(
                "{\"reply\":\"Cộng hai phương trình.\\n**Đáp án:** x = 2; y = 3\",\"finalAnswer\":null}", 0);
        assertEquals("x = 2; y = 3", out.finalAnswer);
        assertEquals(1, out.reply.split("Đáp án").length - 1);
    }

    @Test
    void conceptQuestionHasNoFinalAnswer() {
        TutorOutput out = TutorResponseParser.parse("{\"reply\":\"Phân số là...\",\"finalAnswer\":null}", 0);
        assertNull(out.finalAnswer);
        assertEquals("Phân số là...", out.reply);
    }

    @Test
    void parsesFullJsonAndDropsOutOfRangeSources() {
        TutorOutput out = TutorResponseParser.parse("""
                {"reply":"Em xem lại mẫu số nhé [2]","stepByStepHints":["Bước 1","Bước 2"],
                 "misconceptionReason":"Cộng cả mẫu số","usedSources":[2, 9, 2, 0]}
                """, 3);

        assertEquals("Em xem lại mẫu số nhé [2]", out.reply);
        assertEquals(List.of("Bước 1", "Bước 2"), out.stepByStepHints);
        assertEquals("Cộng cả mẫu số", out.misconceptionReason);
        assertEquals(List.of(2), out.usedSources);
        assertNull(out.interactiveQuiz);
    }

    @Test
    void stripsMarkdownFenceAroundJson() {
        TutorOutput out = TutorResponseParser.parse("```json\n{\"reply\":\"Xin chào\"}\n```", 0);
        assertEquals("Xin chào", out.reply);
    }

    @Test
    void usesRawTextWhenNotJson() {
        TutorOutput out = TutorResponseParser.parse("Chỉ là văn bản thường", 0);
        assertEquals("Chỉ là văn bản thường", out.reply);
    }

    @Test
    void rejectsJsonWithoutReply() {
        assertThrows(IllegalArgumentException.class, () -> TutorResponseParser.parse("{\"stepByStepHints\":[]}", 0));
    }

    @Test
    void keepsQuizOnlyWhenAnswerIsOneOfTheOptions() {
        TutorOutput ok = TutorResponseParser.parse("""
                {"reply":"Thử sức nhé","interactiveQuiz":{"question":"1/2 + 1/2 = ?",
                 "options":["A. 1","B. 2/4","C. 1/4","D. 2"],"correctAnswer":"A","explanation":"Cộng tử số."}}
                """, 0);
        assertNotNull(ok.interactiveQuiz);
        assertEquals("A. 1", ok.interactiveQuiz.getCorrectAnswer());

        TutorOutput bad = TutorResponseParser.parse("""
                {"reply":"Thử sức nhé","interactiveQuiz":{"question":"1/2 + 1/2 = ?",
                 "options":["A. 1","B. 2/4"],"correctAnswer":"E. 3"}}
                """, 0);
        assertNull(bad.interactiveQuiz);
    }

    @Test
    void resolvesAnswerWrittenWithoutLetter() {
        assertEquals("B. 3/4", TutorResponseParser.resolveAnswer("3/4", List.of("A. 1/4", "B. 3/4")));
        assertEquals("B. 3/4", TutorResponseParser.resolveAnswer("b)", List.of("A. 1/4", "B. 3/4")));
        assertNull(TutorResponseParser.resolveAnswer("", List.of("A. 1/4")));
    }
}
