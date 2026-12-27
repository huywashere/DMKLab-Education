package com.example.learning.progress.service;

import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import com.example.learning.identity.entity.User;
import com.example.learning.identity.repository.UserRepository;
import com.example.learning.progress.dto.ProgressDto;
import com.example.learning.progress.entity.LearningProgress;
import com.example.learning.progress.repository.LearningProgressRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProgressService {

    static final int VIDEO_COMPLETION_POINTS = 50;

    private final LearningProgressRepository progressRepository;
    private final UserRepository userRepository;
    private final com.example.learning.identity.service.UserService userService;
    private final LessonRepository lessonRepository;

    @Transactional
    public ProgressDto.ProgressResponse updateProgress(
            UUID userId,
            UUID lessonId,
            ProgressDto.UpdateProgressRequest req) {

        // Thời lượng lấy từ DB; durationSeconds trình duyệt gửi bị bỏ qua (gửi 1/1 từng đủ để lấy điểm mọi bài).
        Lesson lesson = lessonRepository.findById(lessonId)
                .filter(Lesson::isPublished)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy bài học"));
        int duration = Math.max(0, lesson.getVideoDurationSeconds());
        int position = Math.max(0, req.getPositionSeconds());
        if (duration > 0) position = Math.min(position, duration);
        Instant now = Instant.now();

        LearningProgress progress = progressRepository.findByUserIdAndLessonId(userId, lessonId)
                .orElseGet(() -> LearningProgress.builder()
                        .userId(userId)
                        .lessonId(lessonId)
                        .positionSeconds(0)
                        .isCompleted(false)
                        .masteryLevel("FAMILIAR")
                        .build());
        if (progress.getStartedAt() == null) progress.setStartedAt(now);
        progress.setPositionSeconds(position);
        LearningProgress saved = progressRepository.saveAndFlush(progress);

        // Xong bài: đã tới 80% video (hoặc 2 phút nếu bài chưa có thời lượng) VÀ đã ở trên bài ít nhất
        // nửa khoảng đó theo đồng hồ server (cho phép tua 2x), nên không thể khai vị trí cuối ngay lập tức.
        int required = duration > 0 ? (int) Math.ceil(duration * 0.8) : 120;
        long elapsed = Duration.between(saved.getStartedAt(), now).getSeconds();
        boolean shouldComplete = position >= required && elapsed >= required / 2;

        int awarded = 0;
        boolean completed = saved.isCompleted();
        String mastery = saved.getMasteryLevel();
        // Cập nhật có điều kiện: chỉ một request đổi được is_completed false -> true, nên điểm chỉ cộng một lần.
        if (shouldComplete && !completed && progressRepository.markVideoCompletedFirstTime(userId, lessonId, now) == 1) {
            awarded = VIDEO_COMPLETION_POINTS;
            completed = true;
            mastery = "PROFICIENT";
            userRepository.addEnergyPoints(userId, VIDEO_COMPLETION_POINTS);
            userService.evictProfile(userId);
        }

        return ProgressDto.ProgressResponse.builder()
                .lessonId(saved.getLessonId())
                .positionSeconds(saved.getPositionSeconds())
                .isCompleted(completed)
                .masteryLevel(mastery)
                .energyPointsAwarded(awarded)
                .lastAccessedAt(saved.getLastAccessedAt())
                .build();
    }

    @Transactional(readOnly = true)
    public Optional<ProgressDto.ProgressResponse> getProgress(UUID userId, UUID lessonId) {
        return progressRepository.findByUserIdAndLessonId(userId, lessonId)
                .map(p -> ProgressDto.ProgressResponse.builder()
                        .lessonId(p.getLessonId())
                        .positionSeconds(p.getPositionSeconds())
                        .isCompleted(p.isCompleted())
                        .masteryLevel(p.getMasteryLevel())
                        .energyPointsAwarded(0)
                        .lastAccessedAt(p.getLastAccessedAt())
                        .build());
    }

    @Transactional(readOnly = true)
    public ProgressDto.ProgressSummaryResponse getSummary(UUID userId) {
        long completed = progressRepository.countByUserIdAndIsCompletedTrue(userId);
        User user = userRepository.findById(userId).orElse(null);

        int points = user != null ? user.getEnergyPoints() : 1000;
        int streak = user != null ? user.getStreakDays() : 1;

        String rank = "Học Viên Năng Nổ";
        if (points >= 15000) rank = "Bậc Thầy DMKLab";
        else if (points >= 5000) rank = "Chiến Binh Tri Thức";

        return ProgressDto.ProgressSummaryResponse.builder()
                .completedLessonsCount(completed)
                .totalEnergyPoints(points)
                .streakDays(streak)
                .currentRank(rank)
                .build();
    }

    @Transactional
    public int processBatchSync(java.util.List<java.util.Map<String, Object>> records) {
        if (records == null || records.isEmpty()) return 0;
        int count = 0;
        for (java.util.Map<String, Object> r : records) {
            try {
                String uStr = (String) r.get("userId");
                String lStr = (String) r.get("lessonId");
                if (uStr == null || lStr == null) continue;
                UUID userId = UUID.fromString(uStr);
                UUID lessonId = UUID.fromString(lStr);
                int pos = r.get("positionSeconds") instanceof Number ? ((Number) r.get("positionSeconds")).intValue() : 0;
                boolean completed = Boolean.TRUE.equals(r.get("isCompleted"));

                LearningProgress progress = progressRepository.findByUserIdAndLessonId(userId, lessonId)
                        .orElseGet(() -> LearningProgress.builder()
                                .userId(userId)
                                .lessonId(lessonId)
                                .positionSeconds(0)
                                .isCompleted(false)
                                .masteryLevel("FAMILIAR")
                                .build());

                if (pos > progress.getPositionSeconds()) {
                    progress.setPositionSeconds(pos);
                }
                if (completed) {
                    if (!progress.isCompleted()) progress.setCompletedAt(java.time.Instant.now());
                    progress.setCompleted(true);
                    progress.setMasteryLevel("PROFICIENT");
                }
                progressRepository.save(progress);
                count++;
            } catch (Exception ignored) {
            }
        }
        return count;
    }
}
