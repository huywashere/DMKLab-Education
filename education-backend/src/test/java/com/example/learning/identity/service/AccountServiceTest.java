package com.example.learning.identity.service;

import com.example.learning.ai.repository.ChatMessageRepository;
import com.example.learning.ai.repository.ChatSessionRepository;
import com.example.learning.identity.entity.User;
import com.example.learning.identity.entity.UserRole;
import com.example.learning.identity.repository.LoginSessionRepository;
import com.example.learning.identity.repository.UserRepository;
import com.example.learning.platform.email.EmailService;
import com.example.learning.platform.security.OneTimeCodeService;
import com.example.learning.platform.security.ShortLivedStore;
import com.example.learning.progress.repository.LearningProgressRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.mockito.AdditionalAnswers.returnsFirstArg;

class AccountServiceTest {

    private final UserRepository users = mock(UserRepository.class);
    private final EmailService email = mock(EmailService.class);
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private final ShortLivedStore store = new ShortLivedStore();
    private AccountService service;
    private User child;

    @BeforeEach
    void setUp() {
        service = new AccountService(users, encoder, email, new OneTimeCodeService(store), store,
                mock(LearningProgressRepository.class), mock(ChatSessionRepository.class), mock(ChatMessageRepository.class),
                mock(LoginSessionRepository.class), mock(com.example.learning.progress.service.StudyDataService.class),
                "https://web.example.test/");
        child = User.builder().id(UUID.randomUUID()).username("be_na").email("na@example.test").fullName("Bé <Na>")
                .role(UserRole.STUDENT).passwordHash(encoder.encode("Mat-khau-cua-na")).active(true)
                .birthYear(2016).parentEmail("me@example.test").consentStatus("PENDING")
                .totpSecret("secret").totpEnabled(true).build();
        when(users.findById(child.getId())).thenReturn(Optional.of(child));
        when(users.save(any())).thenAnswer(returnsFirstArg());
    }

    private String consentToken() {
        service.sendParentConsentRequest(child);
        ArgumentCaptor<String> html = ArgumentCaptor.forClass(String.class);
        verify(email).sendEmail(eq("me@example.test"), any(), html.capture());
        assertTrue(html.getValue().contains("Bé &lt;Na&gt;"), "tên phải được escape trong email");
        Matcher m = Pattern.compile("https://web\\.example\\.test/parent-consent\\?token=([A-Za-z0-9_-]{43})").matcher(html.getValue());
        assertTrue(m.find());
        return m.group(1);
    }

    @Test
    void parentApprovesOnce() {
        String token = consentToken();
        assertEquals("Bé <Na>", service.describeConsentRequest(token).get("fullName"));
        service.decideConsent(token, true);
        assertEquals("GRANTED", child.getConsentStatus());
        assertTrue(child.isActive());
        assertThrows(IllegalArgumentException.class, () -> service.decideConsent(token, false), "link chỉ dùng một lần");
    }

    @Test
    void parentDenialLocksAccount() {
        service.decideConsent(consentToken(), false);
        assertEquals("DENIED", child.getConsentStatus());
        assertFalse(child.isActive());
        assertThrows(IllegalArgumentException.class, () -> service.describeConsentRequest("bịa-ra"));
    }

    @Test
    void exportLeavesOutSecrets() {
        Map<String, Object> data = service.exportData(child);
        String text = data.toString();
        assertFalse(text.contains(child.getPasswordHash()));
        assertFalse(text.contains("secret"));
        assertEquals("me@example.test", ((Map<?, ?>) data.get("profile")).get("parentEmail"));
    }

    @Test
    void deleteNeedsPasswordAndAnonymises() {
        assertThrows(IllegalArgumentException.class, () -> service.deleteAccount(child, "sai"));
        assertTrue(child.isActive());
        service.deleteAccount(child, "Mat-khau-cua-na");
        assertFalse(child.isActive());
        assertTrue(child.getEmail().endsWith("@deleted.invalid"));
        assertEquals("Tài khoản đã xoá", child.getFullName());
        assertNull(child.getParentEmail());
        assertNull(child.getTotpSecret());
        assertFalse(encoder.matches("Mat-khau-cua-na", child.getPasswordHash()));
    }
}
