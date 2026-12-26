package com.example.learning.progress.service;

import com.example.learning.academics.entity.Grade;
import com.example.learning.academics.entity.Subject;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import com.example.learning.progress.entity.LearningProgress;
import com.example.learning.progress.repository.LearningProgressRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class DashboardServiceTest {

    private final UUID userId = UUID.randomUUID();
    private LessonRepository lessons;
    private LearningProgressRepository progress;
    private DashboardService service;

    private final Grade grade5 = Grade.builder().id(UUID.randomUUID()).name("Lớp 5").code("GRADE_5").build();
    private final Subject math = Subject.builder().id(UUID.randomUUID()).grade(grade5).name("Toán").color("#1865F2").build();
    private final Subject science = Subject.builder().id(UUID.randomUUID()).grade(grade5).name("Khoa học").build();

    private Lesson lesson(Subject s, String title, int order, int duration, boolean published) {
        return Lesson.builder().id(UUID.randomUUID()).subject(s).title(title).displayOrder(order)
                .videoDurationSeconds(duration).videoUrl("https://cdn.example/v.mp4").published(published).build();
    }

    @BeforeEach
    void setUp() {
        lessons = mock(LessonRepository.class);
        progress = mock(LearningProgressRepository.class);
        service = new DashboardService(lessons, progress);
        service.clock = Clock.fixed(Instant.parse("2026-12-20T00:00:00Z"), ZoneOffset.UTC);
        when(progress.findFirstByUserIdAndIsCompletedFalseOrderByLastAccessedAtDesc(any())).thenReturn(Optional.empty());
        when(progress.findFirstByUserIdOrderByLastAccessedAtDesc(any())).thenReturn(Optional.empty());
    }

    @Test
    void countsPerSubjectProgressAndResumesUnfinishedLesson() {
        Lesson m1 = lesson(math, "Phân số", 1, 600, true);
        Lesson m2 = lesson(math, "Số thập phân", 2, 400, true);
        Lesson s1 = lesson(science, "Nước", 1, 300, true);
        when(lessons.findPublishedByGradeCode("GRADE_5")).thenReturn(List.of(m1, m2, s1));

        LearningProgress done = LearningProgress.builder().userId(userId).lessonId(m1.getId())
                .isCompleted(true).masteryLevel("MASTERED").positionSeconds(600).build();
        LearningProgress halfway = LearningProgress.builder().userId(userId).lessonId(m2.getId())
                .isCompleted(false).masteryLevel("FAMILIAR").positionSeconds(100).build();
        when(progress.findByUserIdAndLessonIdIn(eq(userId), anyCollection())).thenReturn(List.of(done, halfway));
        when(progress.findFirstByUserIdAndIsCompletedFalseOrderByLastAccessedAtDesc(userId)).thenReturn(Optional.of(halfway));
        when(lessons.findWithSubjectAndGradeById(m2.getId())).thenReturn(Optional.of(m2));
        when(progress.countByUserIdAndCompletedAtAfter(eq(userId), eq(Instant.parse("2026-12-13T00:00:00Z")))).thenReturn(1L);
        when(progress.countByUserIdAndIsCompletedTrue(userId)).thenReturn(5L);

        DashboardService.Dashboard d = service.build(userId, "grade_5");

        assertEquals("GRADE_5", d.gradeCode());
        assertEquals("Lớp 5", d.gradeName());
        assertEquals(3, d.totalLessons());
        assertEquals(1, d.completedLessons());
        assertEquals(33, d.masteryPercent());
        assertEquals(1, d.completedThisWeek());
        assertEquals(5, d.completedAllTime());
        assertEquals(DashboardService.WEEKLY_GOAL, d.weeklyGoal());

        assertEquals(2, d.subjects().size());
        assertEquals("Toán", d.subjects().get(0).name());
        assertEquals(2, d.subjects().get(0).totalLessons());
        assertEquals(1, d.subjects().get(0).completedLessons());
        assertEquals("NOT_STARTED", d.subjects().get(1).lessons().get(0).masteryLevel());

        assertNotNull(d.resume());
        assertEquals(m2.getId(), d.resume().lesson().id());
        assertEquals(25, d.resume().percent());
        assertEquals("Toán", d.resume().lesson().subjectName());
    }

    @Test
    void skipsResumeWhenLessonWasUnpublished() {
        Lesson hidden = lesson(math, "Đã gỡ", 1, 600, false);
        LearningProgress p = LearningProgress.builder().userId(userId).lessonId(hidden.getId()).positionSeconds(60).build();
        when(lessons.findPublishedByGradeCode(any())).thenReturn(List.of());
        when(progress.findFirstByUserIdAndIsCompletedFalseOrderByLastAccessedAtDesc(userId)).thenReturn(Optional.of(p));
        when(lessons.findWithSubjectAndGradeById(hidden.getId())).thenReturn(Optional.of(hidden));

        DashboardService.Dashboard d = service.build(userId, "GRADE_5");

        assertNull(d.resume());
        assertEquals(0, d.totalLessons());
        assertEquals(0, d.masteryPercent());
        verify(progress, never()).findByUserIdAndLessonIdIn(any(), anyCollection());
    }
}
