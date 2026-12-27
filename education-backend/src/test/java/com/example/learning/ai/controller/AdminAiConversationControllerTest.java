package com.example.learning.ai.controller;

import com.example.learning.ai.entity.ChatMessage;
import com.example.learning.ai.entity.ChatSession;
import com.example.learning.ai.repository.ChatMessageRepository;
import com.example.learning.ai.repository.ChatSessionRepository;
import com.example.learning.audit.service.AuditService;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.platform.exception.GlobalExceptionHandler;
import com.example.learning.platform.security.UserPrincipal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AdminAiConversationControllerTest {

    private final ChatSessionRepository sessions = mock(ChatSessionRepository.class);
    private final ChatMessageRepository messages = mock(ChatMessageRepository.class);
    private final AuditService auditService = mock(AuditService.class);
    private final UUID adminId = UUID.randomUUID();
    private final UUID studentId = UUID.randomUUID();
    private final UUID sessionId = UUID.randomUUID();
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new AdminAiConversationController(
                        mock(NamedParameterJdbcTemplate.class), sessions, messages, auditService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .build();
        UserPrincipal admin = UserPrincipal.builder()
                .id(adminId).username("admin").role(UserRole.ADMIN).authorities(List.of()).active(true).build();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(admin, null, admin.getAuthorities()));
        when(messages.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private void sessionOfType(String type) {
        when(sessions.findById(sessionId)).thenReturn(Optional.of(
                ChatSession.builder().id(sessionId).userId(studentId).sessionType(type).title("Phân số").build()));
    }

    @Test
    void replySavesTeacherMessageAndIsAudited() throws Exception {
        sessionOfType("LEARNING");

        mockMvc.perform(post("/api/v1/admin/ai/conversations/" + sessionId + "/reply")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"  Em xem lại bước quy đồng nhé.  \"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.senderRole").value("TEACHER"));

        ArgumentCaptor<ChatMessage> saved = ArgumentCaptor.forClass(ChatMessage.class);
        verify(messages).save(saved.capture());
        assertEquals(sessionId, saved.getValue().getSessionId());
        assertEquals("Em xem lại bước quy đồng nhé.", saved.getValue().getContent());
        verify(auditService).logAction(eq(adminId), eq("AI_CHAT_TEACHER_REPLY"), eq("AI_CHAT"), eq(sessionId.toString()), anyString(), any());
    }

    @Test
    void cannotReplyIntoAdminAssistantSessions() throws Exception {
        sessionOfType("ADMIN");

        mockMvc.perform(post("/api/v1/admin/ai/conversations/" + sessionId + "/reply")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Chào\"}"))
                .andExpect(status().isNotFound());
        verify(messages, never()).save(any());
    }

    @Test
    void rejectsBlankReply() throws Exception {
        sessionOfType("LEARNING");

        mockMvc.perform(post("/api/v1/admin/ai/conversations/" + sessionId + "/reply")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"   \"}"))
                .andExpect(status().isBadRequest());
        verify(messages, never()).save(any());
    }

    @Test
    void viewingMessagesIsAudited() throws Exception {
        sessionOfType("LEARNING");
        when(messages.findBySessionIdOrderByCreatedAtAsc(sessionId)).thenReturn(List.of(
                ChatMessage.builder().id(UUID.randomUUID()).sessionId(sessionId).senderRole("USER").content("3/4 - 1/2?").build()));

        mockMvc.perform(get("/api/v1/admin/ai/conversations/" + sessionId + "/messages"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].content").value("3/4 - 1/2?"));
        verify(auditService).logAction(eq(adminId), eq("AI_CHAT_VIEW"), eq("AI_CHAT"), eq(sessionId.toString()), anyString(), any());
    }
}
