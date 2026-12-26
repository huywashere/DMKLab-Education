package com.example.learning.content.dto;

import com.example.learning.academics.entity.Subject;
import com.example.learning.content.entity.Lesson;

import java.util.UUID;

/** Bài học kèm tên môn / lớp, cho các màn hình học sinh (không lộ entity JPA ra ngoài). */
public record LessonSummary(
        UUID id,
        String title,
        String description,
        String videoUrl,
        int durationSeconds,
        String thumbnailUrl,
        int displayOrder,
        UUID subjectId,
        String subjectName,
        String subjectColor,
        String gradeName,
        String gradeCode) {

    /** Lesson phải được nạp sẵn subject và grade (JOIN FETCH). */
    public static LessonSummary from(Lesson l) {
        Subject s = l.getSubject();
        return new LessonSummary(
                l.getId(),
                l.getTitle(),
                l.getDescription(),
                l.getVideoUrl(),
                l.getVideoDurationSeconds(),
                l.getThumbnailUrl(),
                l.getDisplayOrder(),
                s != null ? s.getId() : null,
                s != null ? s.getName() : null,
                s != null ? s.getColor() : null,
                s != null && s.getGrade() != null ? s.getGrade().getName() : null,
                s != null && s.getGrade() != null ? s.getGrade().getCode() : null);
    }
}
