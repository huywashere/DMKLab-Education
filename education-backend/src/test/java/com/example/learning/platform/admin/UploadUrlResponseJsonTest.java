package com.example.learning.platform.admin;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class UploadUrlResponseJsonTest {

    /** Trang Media của admin dừng tải lên nếu không thấy khoá "isLiveConfigured" = true. */
    @Test
    void liveFlagIsSerializedUnderTheNameTheFrontendReads() throws Exception {
        AdminDto.UploadUrlResponse res = AdminDto.UploadUrlResponse.builder().isLiveConfigured(true).build();

        var json = new ObjectMapper().readTree(new ObjectMapper().writeValueAsString(res));

        assertTrue(json.has("isLiveConfigured"));
        assertEquals(true, json.get("isLiveConfigured").asBoolean());
    }
}
