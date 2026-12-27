package com.example.learning.content.controller;

import com.example.learning.academics.entity.Grade;
import com.example.learning.academics.entity.Subject;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class CatalogControllerTest {

    private LessonRepository repo;
    private CatalogController controller;

    @BeforeEach
    void setUp() {
        repo = mock(LessonRepository.class);
        controller = new CatalogController(repo);
    }

    @Test
    void shortQueryDoesNotHitDatabase() {
        assertTrue(controller.search(" a ", 8).getBody().getData().isEmpty());
        verifyNoInteractions(repo);
    }

    @Test
    void searchEscapesLikeWildcardsAndCapsLimit() {
        when(repo.searchPublished(anyString(), anyString(), anyString(), any())).thenReturn(List.of());

        controller.search("50%_Off\\", 500);

        verify(repo).searchPublished(eq("%50\\%\\_off\\\\%"), anyString(), anyString(), argThat((Pageable p) -> p.getPageSize() == 20));
    }

    @Test
    void searchTermIsFoldedToPlainLowercase() {
        when(repo.searchPublished(anyString(), anyString(), anyString(), any())).thenReturn(List.of());

        controller.search("  Phân SỐ Đại  ", 8);

        verify(repo).searchPublished(eq("%phan so dai%"), eq(CatalogController.VI_ACCENTED), eq(CatalogController.VI_PLAIN), any());
    }

    @Test
    void translateTablesLineUpCharForChar() {
        // translate() maps by position: every accented char needs exactly one plain ASCII letter.
        assertEquals(CatalogController.VI_ACCENTED.length(), CatalogController.VI_PLAIN.length());
        assertTrue(CatalogController.VI_PLAIN.matches("[a-z]+"));
        assertEquals("toan lop 6", CatalogController.foldVietnamese("Toán Lớp 6"));
    }

    @Test
    void unpublishedLessonIsNotFound() {
        Subject s = Subject.builder().id(UUID.randomUUID()).grade(Grade.builder().name("Lớp 1").code("GRADE_1").build()).build();
        Lesson draft = Lesson.builder().id(UUID.randomUUID()).subject(s).title("Nháp").published(false).build();
        when(repo.findWithSubjectAndGradeById(draft.getId())).thenReturn(Optional.of(draft));

        assertThrows(ResponseStatusException.class, () -> controller.lesson(draft.getId()));
    }
}
