package com.example.learning.progress.service;

import com.example.learning.identity.repository.UserRepository;
import com.example.learning.progress.dto.ProgressDto;
import com.example.learning.progress.entity.LearningProgress;
import com.example.learning.progress.repository.LearningProgressRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ProgressCompletionRuleTest {

    private LearningProgressRepository progressRepo;
    private UserRepository userRepo;
    private ProgressService service;
    private final UUID userId = UUID.randomUUID();
    private final UUID lessonId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        progressRepo = mock(LearningProgressRepository.class);
        userRepo = mock(UserRepository.class);
        service = new ProgressService(progressRepo, userRepo);
        when(progressRepo.findByUserIdAndLessonId(userId, lessonId)).thenReturn(Optional.empty());
        when(progressRepo.save(any(LearningProgress.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    private ProgressDto.ProgressResponse watch(int position, int duration) {
        ProgressDto.UpdateProgressRequest req = new ProgressDto.UpdateProgressRequest();
        req.setPositionSeconds(position);
        req.setDurationSeconds(duration);
        return service.updateProgress(userId, lessonId, req);
    }

    @Test
    void twoMinutesOfATenMinuteVideoIsNotCompletion() {
        ProgressDto.ProgressResponse r = watch(120, 600);
        assertFalse(r.isCompleted());
        assertEquals(0, r.getEnergyPointsAwarded());
        verify(userRepo, never()).addEnergyPoints(any(), anyInt());
    }

    @Test
    void eightyPercentCompletesAndAwardsOnce() {
        ProgressDto.ProgressResponse r = watch(480, 600);
        assertTrue(r.isCompleted());
        assertEquals(50, r.getEnergyPointsAwarded());
        verify(userRepo).addEnergyPoints(userId, 50);
    }

    @Test
    void withoutDurationFallsBackToTwoMinutes() {
        assertFalse(watch(119, 0).isCompleted());
        assertTrue(watch(120, 0).isCompleted());
    }
}
