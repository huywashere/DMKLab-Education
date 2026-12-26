package com.example.learning.content.controller;

import com.example.learning.academics.entity.Grade;
import com.example.learning.academics.entity.Subject;
import com.example.learning.academics.repository.SubjectRepository;
import com.example.learning.audit.service.AuditService;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import com.example.learning.content.service.ContentService;
import com.example.learning.platform.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AdminLessonControllerTest {

    private LessonRepository lessons;
    private SubjectRepository subjects;
    private ContentService contentService;
    private AuditService audit;
    private AdminLessonController controller;
    private UserPrincipal admin;
    private Subject subject;

    @BeforeEach
    void setUp() {
        lessons = mock(LessonRepository.class);
        subjects = mock(SubjectRepository.class);
        contentService = mock(ContentService.class);
        audit = mock(AuditService.class);
        controller = new AdminLessonController(lessons, subjects, contentService, audit);
        admin = UserPrincipal.builder().id(UUID.randomUUID()).build();
        subject = Subject.builder().id(UUID.randomUUID()).name("Toán 5")
                .grade(Grade.builder().name("Lớp 5").code("GRADE_5").build()).build();
        when(lessons.save(any(Lesson.class))).thenAnswer(inv -> {
            Lesson l = inv.getArgument(0);
            if (l.getId() == null) l.setId(UUID.randomUUID());
            return l;
        });
    }

    @Test
    void createPlacesLessonAfterLastInSubjectEvictsCacheAndAudits() {
        when(subjects.findById(subject.getId())).thenReturn(Optional.of(subject));
        when(lessons.findMaxDisplayOrderBySubjectId(subject.getId())).thenReturn(7);

        var view = controller.create(new AdminLessonController.LessonInput(
                subject.getId(), "  Phân số  ", " https://cdn.test/a.mp4 ", 600, false), admin).getBody().getData();

        assertEquals("Phân số", view.title());
        assertEquals("https://cdn.test/a.mp4", view.videoUrl());
        assertEquals("Lớp 5", view.grade());
        assertFalse(view.published());
        verify(lessons).save(argThat(l -> l.getDisplayOrder() == 8));
        verify(contentService).evictContentCaches();
        verify(audit).logAction(eq(admin.getId()), eq("CREATE_LESSON"), eq("LESSON"), eq(view.id().toString()), anyString(), any());
    }

    @Test
    void rejectsNonHttpVideoUrl() {
        when(subjects.findById(subject.getId())).thenReturn(Optional.of(subject));
        var input = new AdminLessonController.LessonInput(subject.getId(), "X", "javascript:alert(1)", 0, true);

        assertThrows(ResponseStatusException.class, () -> controller.create(input, admin));
        verify(lessons, never()).save(any());
    }

    @Test
    void publicationToggleIsAudited() {
        Lesson lesson = Lesson.builder().id(UUID.randomUUID()).subject(subject).title("Bài 1").published(false).build();
        when(lessons.findWithSubjectAndGradeById(lesson.getId())).thenReturn(Optional.of(lesson));

        var view = controller.setPublication(lesson.getId(), new AdminLessonController.PublicationInput(true), admin)
                .getBody().getData();

        assertTrue(view.published());
        verify(audit).logAction(eq(admin.getId()), eq("PUBLISH_LESSON"), eq("LESSON"), anyString(), anyString(), any());
    }

    @Test
    void deleteMissingLessonIs404() {
        UUID id = UUID.randomUUID();
        when(lessons.findById(id)).thenReturn(Optional.empty());

        assertThrows(ResponseStatusException.class, () -> controller.delete(id, admin));
        verifyNoInteractions(contentService, audit);
    }
}
