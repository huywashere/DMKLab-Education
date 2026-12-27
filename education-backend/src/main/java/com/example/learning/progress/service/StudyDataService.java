package com.example.learning.progress.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

/**
 * Bài đã lưu, ghi chú và câu cần ôn của một học sinh, lưu nguyên một khối JSON do trình duyệt gửi lên.
 * shortcut: ghi đè cả khối (máy gửi sau thắng); nếu cần sửa cùng lúc trên nhiều máy thì tách thành bảng theo từng mục.
 */
@Service
@RequiredArgsConstructor
public class StudyDataService {

    /** Đủ cho vài trăm ghi chú và câu ôn; chặn trình duyệt gửi khối quá lớn làm đầy DB. */
    public static final int MAX_BYTES = 256 * 1024;

    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    public JsonNode get(UUID userId) {
        List<String> rows = jdbc.queryForList("SELECT data FROM user_study_data WHERE user_id = ?", String.class, userId);
        try {
            return mapper.readTree(rows.isEmpty() ? "{}" : rows.get(0));
        } catch (JsonProcessingException e) {
            return mapper.createObjectNode();
        }
    }

    // Pool tắt auto-commit (application.yml): ghi ngoài transaction sẽ bị rollback âm thầm.
    @Transactional
    public void save(UUID userId, JsonNode data) {
        if (data == null || !data.isObject()) {
            throw new IllegalArgumentException("Dữ liệu ôn tập phải là một đối tượng JSON.");
        }
        String json = data.toString();
        if (json.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) {
            throw new IllegalArgumentException("Dữ liệu ôn tập quá lớn, em xoá bớt ghi chú cũ nhé.");
        }
        jdbc.update("""
                INSERT INTO user_study_data (user_id, data, updated_at) VALUES (?, ?, now())
                ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()
                """, userId, json);
    }

    @Transactional
    public void delete(UUID userId) {
        jdbc.update("DELETE FROM user_study_data WHERE user_id = ?", userId);
    }
}
