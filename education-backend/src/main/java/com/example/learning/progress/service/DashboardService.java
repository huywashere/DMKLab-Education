package com.example.learning.progress.service;

import com.example.learning.academics.entity.Subject;
import com.example.learning.content.dto.LessonSummary;
import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import com.example.learning.progress.entity.LearningProgress;
import com.example.learning.progress.repository.LearningProgressRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Số liệu thật cho bảng học tập của học sinh, tính từ learning_progress và các bài đã xuất bản. */
@Service
@RequiredArgsConstructor
public class DashboardService {

    /** Mục tiêu mặc định: hoàn thành 4 bài mỗi tuần. */
    public static final int WEEKLY_GOAL = 4;

    private final LessonRepository lessonRepository;
    private final LearningProgressRepository progressRepository;
    Clock clock = Clock.systemUTC();

    public record LessonProgressItem(LessonSummary lesson, boolean completed, int positionSeconds, String masteryLevel) {}

    public record SubjectProgress(UUID id, String name, String color, String icon,
                                  int totalLessons, int completedLessons, List<LessonProgressItem> lessons) {}

    public record ResumeLesson(LessonSummary lesson, int positionSeconds, int percent, String masteryLevel, boolean completed) {}

    public record Dashboard(String gradeCode, String gradeName, ResumeLesson resume, List<SubjectProgress> subjects,
                            int totalLessons, int completedLessons, int masteryPercent,
                            long completedThisWeek, int weeklyGoal, long completedAllTime) {}

    @Transactional(readOnly = true)
    public Dashboard build(UUID userId, String gradeCode) {
        String code = gradeCode == null ? "" : gradeCode.trim().toUpperCase(Locale.ROOT);
        List<Lesson> lessons = code.isEmpty() ? List.of() : lessonRepository.findPublishedByGradeCode(code);

        Map<UUID, LearningProgress> progressByLesson = lessons.isEmpty() ? Map.of()
                : progressRepository.findByUserIdAndLessonIdIn(userId,
                        lessons.stream().map(Lesson::getId).toList())
                .stream().collect(Collectors.toMap(LearningProgress::getLessonId, Function.identity(), (a, b) -> a));

        // Gom theo môn, giữ thứ tự hiển thị của môn và bài (đã sắp trong truy vấn).
        Map<UUID, List<Lesson>> bySubject = new LinkedHashMap<>();
        Map<UUID, Subject> subjects = new HashMap<>();
        for (Lesson l : lessons) {
            bySubject.computeIfAbsent(l.getSubject().getId(), k -> new ArrayList<>()).add(l);
            subjects.putIfAbsent(l.getSubject().getId(), l.getSubject());
        }

        List<SubjectProgress> subjectProgress = new ArrayList<>();
        int completedInGrade = 0;
        for (Map.Entry<UUID, List<Lesson>> e : bySubject.entrySet()) {
            Subject s = subjects.get(e.getKey());
            List<LessonProgressItem> items = new ArrayList<>();
            int done = 0;
            for (Lesson l : e.getValue()) {
                LearningProgress p = progressByLesson.get(l.getId());
                boolean completed = p != null && p.isCompleted();
                if (completed) done++;
                items.add(new LessonProgressItem(LessonSummary.from(l), completed,
                        p != null ? p.getPositionSeconds() : 0,
                        p != null ? p.getMasteryLevel() : "NOT_STARTED"));
            }
            completedInGrade += done;
            subjectProgress.add(new SubjectProgress(s.getId(), s.getName(), s.getColor(), s.getIcon(),
                    items.size(), done, items));
        }

        String gradeName = lessons.isEmpty() ? null : lessons.get(0).getSubject().getGrade().getName();
        int mastery = lessons.isEmpty() ? 0 : Math.round(completedInGrade * 100f / lessons.size());
        long thisWeek = progressRepository.countByUserIdAndCompletedAtAfter(userId,
                clock.instant().minus(Duration.ofDays(7)));
        long allTime = progressRepository.countByUserIdAndIsCompletedTrue(userId);

        return new Dashboard(code, gradeName, findResume(userId), subjectProgress, lessons.size(), completedInGrade,
                mastery, thisWeek, WEEKLY_GOAL, allTime);
    }

    /** Bài học dở gần nhất; nếu không có thì bài mở gần nhất. Bỏ qua bài đã gỡ xuất bản. */
    private ResumeLesson findResume(UUID userId) {
        Optional<LearningProgress> p = progressRepository.findFirstByUserIdAndIsCompletedFalseOrderByLastAccessedAtDesc(userId)
                .or(() -> progressRepository.findFirstByUserIdOrderByLastAccessedAtDesc(userId));
        if (p.isEmpty()) return null;
        LearningProgress progress = p.get();
        return lessonRepository.findWithSubjectAndGradeById(progress.getLessonId())
                .filter(Lesson::isPublished)
                .map(l -> {
                    int duration = l.getVideoDurationSeconds();
                    int percent = progress.isCompleted() ? 100
                            : duration > 0 ? Math.min(100, Math.round(progress.getPositionSeconds() * 100f / duration)) : 0;
                    return new ResumeLesson(LessonSummary.from(l), progress.getPositionSeconds(), percent,
                            progress.getMasteryLevel(), progress.isCompleted());
                })
                .orElse(null);
    }
}
