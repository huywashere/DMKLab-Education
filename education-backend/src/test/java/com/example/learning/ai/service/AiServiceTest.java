package com.example.learning.ai.service;

import com.example.learning.ai.dto.AiChatDto;
import com.example.learning.ai.entity.ChatMessage;
import com.example.learning.ai.entity.ChatSession;
import com.example.learning.ai.exception.AiQuotaExceededException;
import com.example.learning.ai.repository.ChatMessageRepository;
import com.example.learning.ai.repository.ChatSessionRepository;
import com.example.learning.ai.config.AiProperties;
import com.example.learning.ai.knowledge.KnowledgeRetriever;
import com.example.learning.ai.llm.OpenAiClient;
import com.example.learning.ai.usage.AiUsageService;
import com.example.learning.content.repository.LessonRepository;
import org.springframework.transaction.PlatformTransactionManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class AiServiceTest {

    private final ChatSessionRepository sessionRepository = mock(ChatSessionRepository.class);
    private final ChatMessageRepository messageRepository = mock(ChatMessageRepository.class);
    private final LessonRepository lessonRepository = mock(LessonRepository.class);
    private final KnowledgeRetriever retriever = mock(KnowledgeRetriever.class);
    private final OpenAiClient openAiClient = mock(OpenAiClient.class);
    private final AiUsageService usageService = mock(AiUsageService.class);
    private final AiService service = new AiService(sessionRepository, messageRepository, lessonRepository,
            retriever, openAiClient, usageService, new AiProperties(), new RuleBasedTutor(),
            mock(PlatformTransactionManager.class));

    private final UUID userId = UUID.randomUUID();
    private final UUID otherUserId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(service, "dailyQuota", 30);
        ReflectionTestUtils.setField(service, "quotaTimezone", "Asia/Ho_Chi_Minh");
        when(sessionRepository.save(any())).thenAnswer(inv -> {
            ChatSession s = inv.getArgument(0);
            if (s.getId() == null) s.setId(UUID.randomUUID());
            return s;
        });
        when(messageRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void doesNotWriteIntoAnotherUsersSession() {
        UUID foreignSessionId = UUID.randomUUID();
        // Phiên này thuộc người khác: truy vấn theo (id, userId, LEARNING) không tìm thấy
        when(sessionRepository.findByIdAndUserIdAndSessionType(foreignSessionId, userId, "LEARNING"))
                .thenReturn(Optional.empty());

        AiChatDto.ChatResponse res = service.processLearningChat(userId, request("Quy đồng là gì?", foreignSessionId));

        assertNotEquals(foreignSessionId, res.getSessionId());
        ArgumentCaptor<ChatMessage> captor = ArgumentCaptor.forClass(ChatMessage.class);
        verify(messageRepository, times(2)).save(captor.capture());
        assertTrue(captor.getAllValues().stream().noneMatch(m -> foreignSessionId.equals(m.getSessionId())));
        verify(sessionRepository, never()).findById(any());
    }

    @Test
    void reusesOwnSession() {
        UUID ownSessionId = UUID.randomUUID();
        ChatSession own = ChatSession.builder().id(ownSessionId).userId(userId).sessionType("LEARNING").build();
        when(sessionRepository.findByIdAndUserIdAndSessionType(ownSessionId, userId, "LEARNING"))
                .thenReturn(Optional.of(own));

        AiChatDto.ChatResponse res = service.processLearningChat(userId, request("Quy đồng là gì?", ownSessionId));

        assertEquals(ownSessionId, res.getSessionId());
        assertTrue(res.isSocraticHint());
    }

    @Test
    void throwsQuotaExceptionWithRetryUntilVietnamMidnight() {
        // 2026-12-25 16:00 UTC = 23:00 giờ Việt Nam -> còn 1 giờ đến lúc reset
        service.clock = Clock.fixed(Instant.parse("2026-12-25T16:00:00Z"), ZoneOffset.UTC);
        when(messageRepository.countUserMessagesSince(eq(userId), any())).thenReturn(30L);

        AiQuotaExceededException ex = assertThrows(AiQuotaExceededException.class,
                () -> service.processLearningChat(userId, request("Câu hỏi", null)));

        assertEquals(3600, ex.getRetryAfterSeconds());
        verify(messageRepository, never()).save(any());
    }

    @Test
    void countsQuotaFromVietnamMidnightAndLocksPerUser() {
        service.clock = Clock.fixed(Instant.parse("2026-12-25T03:00:00Z"), ZoneOffset.UTC);
        when(messageRepository.countUserMessagesSince(eq(userId), any())).thenReturn(5L);

        AiChatDto.ChatResponse res = service.processLearningChat(userId, request("Câu hỏi", null));

        // 0h ngày 25/12 giờ VN = 17:00 UTC ngày 24/12
        verify(messageRepository).countUserMessagesSince(userId, Instant.parse("2026-12-24T17:00:00Z"));
        verify(sessionRepository).acquireUserChatLock("ai-chat:" + userId);
        assertEquals(24, res.getDailyQuotaRemaining());
    }

    @Test
    void masksPiiBeforeSaving() {
        AiChatDto.ChatResponse res = service.processLearningChat(userId,
                request("Số em là 0912345678, email an@example.com, CCCD 001203004567", null));

        assertNotNull(res.getSafetyWarning());
        ArgumentCaptor<ChatMessage> captor = ArgumentCaptor.forClass(ChatMessage.class);
        verify(messageRepository, times(2)).save(captor.capture());
        String stored = captor.getAllValues().get(0).getContent();
        assertFalse(stored.contains("0912345678"));
        assertFalse(stored.contains("an@example.com"));
        assertFalse(stored.contains("001203004567"));
    }

    @Test
    void doesNotFlagOrdinaryLargeNumbersInMathProblems() {
        String math = "Tính 123456789 + 987654321 bằng bao nhiêu?";
        AiChatDto.ChatResponse res = service.processLearningChat(userId, request(math, null));

        assertNull(res.getSafetyWarning());
        assertEquals(math, AiService.maskPii(math));
    }

    @Test
    void flagsIdNumberNextToKeyword() {
        assertEquals("CMND [đã ẩn]", AiService.maskPii("CMND 123456789"));
    }

    @Test
    void historyOfAnotherUsersSessionIsNotFound() {
        UUID sessionId = UUID.randomUUID();
        when(sessionRepository.findById(sessionId)).thenReturn(Optional.of(
                ChatSession.builder().id(sessionId).userId(otherUserId).build()));

        assertThrows(ResponseStatusException.class, () -> service.getSessionHistory(sessionId, userId));
        verify(messageRepository, never()).findBySessionIdOrderByCreatedAtAsc(any());
    }

    @Test
    void historyOfOwnSessionIsReturned() {
        UUID sessionId = UUID.randomUUID();
        when(sessionRepository.findById(sessionId)).thenReturn(Optional.of(
                ChatSession.builder().id(sessionId).userId(userId).build()));
        when(messageRepository.findBySessionIdOrderByCreatedAtAsc(sessionId)).thenReturn(List.of(
                ChatMessage.builder().id(UUID.randomUUID()).sessionId(sessionId).senderRole("USER").content("hi").build()));

        assertEquals(1, service.getSessionHistory(sessionId, userId).size());
    }

    @Test
    void usesFallbackWhenOpenAiNotConfigured() {
        when(openAiClient.isConfigured()).thenReturn(false);

        AiChatDto.ChatResponse res = service.processLearningChat(userId, request("Phân số là gì?", null));

        assertEquals(AiService.ENGINE_FALLBACK, res.getEngine());
        assertFalse(res.getReply().isBlank());
        verify(openAiClient, never()).chat(any(), anyBoolean());
    }

    @Test
    void usesOpenAiAndKeepsOnlyCitationsOfRetrievedSourcesItUsed() {
        when(openAiClient.isConfigured()).thenReturn(true);
        when(retriever.retrieve(any(), any(), eq(userId))).thenReturn(List.of(
                chunk("Phân số lớp 4", "Phân số gồm tử số và mẫu số."),
                chunk("Hỗn số", "Hỗn số gồm phần nguyên và phần phân số.")));
        when(openAiClient.chat(any(), eq(true))).thenReturn(new OpenAiClient.ChatResult(
                "{\"reply\":\"Em thử nghĩ xem mẫu số cho biết gì? [1]\",\"stepByStepHints\":[\"Nhìn mẫu số\"],"
                        + "\"usedSources\":[1, 7]}", 120, 40, "gpt-4o-mini"));

        AiChatDto.ChatResponse res = service.processLearningChat(userId, request("Phân số là gì?", null));

        assertEquals(AiService.ENGINE_OPENAI, res.getEngine());
        assertEquals("gpt-4o-mini", res.getModel());
        assertEquals(2, res.getKnowledgeSourcesFound());
        assertEquals(1, res.getCitations().size());
        assertTrue(res.getCitations().get(0).getTitle().contains("Phân số lớp 4"));
        verify(usageService).recordChat(userId, "gpt-4o-mini", 120, 40);
        ArgumentCaptor<ChatMessage> captor = ArgumentCaptor.forClass(ChatMessage.class);
        verify(messageRepository, times(2)).save(captor.capture());
        assertEquals(160, captor.getAllValues().get(1).getTokensUsed());
    }

    @Test
    void fallsBackWhenOpenAiFails() {
        when(openAiClient.isConfigured()).thenReturn(true);
        when(openAiClient.chat(any(), anyBoolean())).thenThrow(new OpenAiClient.LlmException("HTTP 500", null));

        AiChatDto.ChatResponse res = service.processLearningChat(userId, request("Phân số là gì?", null));

        assertEquals(AiService.ENGINE_FALLBACK, res.getEngine());
        assertFalse(res.getReply().isBlank());
        verify(messageRepository, times(2)).save(any());
    }

    @Test
    void doesNotCallOpenAiWhenMonthlyBudgetExhausted() {
        when(openAiClient.isConfigured()).thenReturn(true);
        when(usageService.isBudgetExhausted()).thenReturn(true);

        AiChatDto.ChatResponse res = service.processLearningChat(userId, request("Phân số là gì?", null));

        assertEquals(AiService.ENGINE_FALLBACK, res.getEngine());
        verify(openAiClient, never()).chat(any(), anyBoolean());
    }

    @Test
    void sendsMaskedMessageToOpenAi() {
        when(openAiClient.isConfigured()).thenReturn(true);
        when(openAiClient.chat(any(), anyBoolean())).thenReturn(
                new OpenAiClient.ChatResult("{\"reply\":\"Thầy hiểu rồi.\"}", 10, 5, "gpt-4o-mini"));

        service.processLearningChat(userId, request("Gọi em số 0912345678 nhé", null));

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<OpenAiClient.Message>> captor = ArgumentCaptor.forClass(List.class);
        verify(openAiClient).chat(captor.capture(), eq(true));
        assertTrue(captor.getValue().stream().noneMatch(m -> m.content().contains("0912345678")));
    }

    private KnowledgeRetriever.RetrievedChunk chunk(String title, String content) {
        return new KnowledgeRetriever.RetrievedChunk(UUID.randomUUID(), UUID.randomUUID(), title, "UPLOAD",
                "tai-lieu.pdf", null, 0, content, 0.8, "SEMANTIC");
    }

    private AiChatDto.ChatRequest request(String message, UUID sessionId) {
        return AiChatDto.ChatRequest.builder().message(message).sessionId(sessionId).build();
    }
}
