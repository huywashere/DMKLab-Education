package com.example.learning.progress.service;

import com.example.learning.content.entity.Lesson;
import com.example.learning.content.repository.LessonRepository;
import com.example.learning.identity.repository.UserRepository;
import com.example.learning.progress.dto.ProgressDto;
import com.example.learning.progress.entity.LearningProgress;
import com.example.learning.progress.repository.LearningProgressRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ProgressCompletionRuleTest {

    private LearningProgressRepository progressRepo;
    private UserRepository userRepo;
    private LessonRepository lessonRepo;
    private ProgressService service;
    private final UUID userId = UUID.randomUUID();
    private final UUID lessonId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        progressRepo = mock(LearningProgressRepository.class);
        userRepo = mock(UserRepository.class);
        lessonRepo = mock(LessonRepository.class);
        service = new ProgressService(progressRepo, userRepo,
                mock(com.example.learning.identity.service.UserService.class), lessonRepo);
        when(progressRepo.saveAndFlush(any(LearningProgress.class))).thenAnswer(inv -> inv.getArgument(0));
        when(progressRepo.markVideoCompletedFirstTime(eq(userId), eq(lessonId), any())).thenReturn(1);
        lesson(true, 600);
    }

    private void lesson(boolean published, int durationSeconds) {
        Lesson l = Lesson.builder().id(lessonId).published(published).videoDurationSeconds(durationSeconds).build();
        when(lessonRepo.findById(lessonId)).thenReturn(Optional.of(l));
    }

    /** Em đã mở bài từ trước bao nhiêu giây (server ghi started_at). */
    private void openedSecondsAgo(long seconds) {
        LearningProgress p = LearningProgress.builder().userId(userId).lessonId(lessonId)
                .startedAt(Instant.now().minusSeconds(seconds)).build();
        when(progressRepo.findByUserIdAndLessonId(userId, lessonId)).thenReturn(Optional.of(p));
    }

    private ProgressDto.ProgressResponse watch(int position, int clientDuration) {
        ProgressDto.UpdateProgressRequest req = new ProgressDto.UpdateProgressRequest();
        req.setPositionSeconds(position);
        req.setDurationSeconds(clientDuration);
        return service.updateProgress(userId, lessonId, req);
    }

    @Test
    void clientDurationIsIgnored() {
        openedSecondsAgo(3600);
        // Video thật dài 600s: khai "video dài 1s, đã xem 1s" không còn lấy được điểm.
        ProgressDto.ProgressResponse r = watch(1, 1);
        assertFalse(r.isCompleted());
        verify(userRepo, never()).addEnergyPoints(any(), anyInt());
    }

    @Test
    void jumpingToTheEndRightAfterOpeningIsNotCompletion() {
        openedSecondsAgo(5);
        ProgressDto.ProgressResponse r = watch(600, 600);
        assertFalse(r.isCompleted());
        verify(progressRepo, never()).markVideoCompletedFirstTime(any(), any(), any());
    }

    @Test
    void positionIsClampedToRealDuration() {
        openedSecondsAgo(10);
        assertEquals(600, watch(99_999, 0).getPositionSeconds());
    }

    @Test
    void twoMinutesOfATenMinuteVideoIsNotCompletion() {
        openedSecondsAgo(3600);
        assertFalse(watch(120, 600).isCompleted());
    }

    @Test
    void eightyPercentAfterEnoughTimeCompletesAndAwardsOnce() {
        openedSecondsAgo(240); // 80% của 600s = 480s, xem nhanh 2x cần ít nhất 240s
        ProgressDto.ProgressResponse r = watch(480, 600);
        assertTrue(r.isCompleted());
        assertEquals(50, r.getEnergyPointsAwarded());
        verify(userRepo).addEnergyPoints(userId, 50);
    }

    @Test
    void concurrentRequestThatLosesTheRaceGetsNoPoints() {
        openedSecondsAgo(3600);
        // Request khác vừa đổi is_completed trước: cập nhật có điều kiện trả 0.
        when(progressRepo.markVideoCompletedFirstTime(eq(userId), eq(lessonId), any())).thenReturn(0);
        ProgressDto.ProgressResponse r = watch(600, 600);
        assertEquals(0, r.getEnergyPointsAwarded());
        verify(userRepo, never()).addEnergyPoints(any(), anyInt());
    }

    @Test
    void lessonWithoutDurationNeedsTwoMinutes() {
        lesson(true, 0);
        openedSecondsAgo(3600);
        assertFalse(watch(119, 0).isCompleted());
        assertTrue(watch(120, 0).isCompleted());
    }

    @Test
    void lateGatewayHeartbeatDoesNotMovePositionBack() {
        LearningProgress p = LearningProgress.builder().userId(userId).lessonId(lessonId)
                .startedAt(Instant.now().minusSeconds(60)).positionSeconds(200).build();
        when(progressRepo.findByUserIdAndLessonId(userId, lessonId)).thenReturn(Optional.of(p));
        // Trang đã lưu 200s qua REST lúc đóng; lô của gateway đến sau còn mang 180s.
        assertEquals(200, service.recordHeartbeat(userId, lessonId, 180).getPositionSeconds());
        assertEquals(230, service.recordHeartbeat(userId, lessonId, 230).getPositionSeconds());
    }

    @Test
    void gatewayHeartbeatFollowsTheSameCompletionRule() {
        openedSecondsAgo(5);
        assertFalse(service.recordHeartbeat(userId, lessonId, 600).isCompleted());
        openedSecondsAgo(240);
        assertTrue(service.recordHeartbeat(userId, lessonId, 480).isCompleted());
        verify(userRepo).addEnergyPoints(userId, 50);
    }

    @Test
    void draftLessonIsNotFound() {
        lesson(false, 600);
        assertThrows(ResponseStatusException.class, () -> watch(10, 600));
        verify(progressRepo, never()).saveAndFlush(any());
    }
}
