package com.example.learning.progress.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class StudyDataServiceTest {

    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final ObjectMapper mapper = new ObjectMapper();
    private final StudyDataService service = new StudyDataService(jdbc, mapper);
    private final UUID user = UUID.randomUUID();

    @Test
    void savesAnObjectAndRejectsOtherShapesOrHugeBlocks() throws Exception {
        service.save(user, mapper.readTree("{\"bookmarks\":[{\"id\":\"a\"}]}"));
        verify(jdbc).update(contains("ON CONFLICT"), eq(user), eq("{\"bookmarks\":[{\"id\":\"a\"}]}"));

        assertThrows(IllegalArgumentException.class, () -> service.save(user, mapper.readTree("[1,2]")));
        assertThrows(IllegalArgumentException.class, () -> service.save(user, null));
        String huge = "{\"notes\":\"" + "x".repeat(StudyDataService.MAX_BYTES) + "\"}";
        assertThrows(IllegalArgumentException.class, () -> service.save(user, mapper.readTree(huge)));
        verifyNoMoreInteractions(jdbc);
    }

    @Test
    void returnsEmptyObjectWhenNothingSaved() {
        when(jdbc.queryForList(anyString(), eq(String.class), eq(user))).thenReturn(List.of());
        assertEquals("{}", service.get(user).toString());
    }
}
