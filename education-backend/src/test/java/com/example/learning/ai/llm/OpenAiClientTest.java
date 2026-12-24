package com.example.learning.ai.llm;

import com.example.learning.ai.config.AiProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class OpenAiClientTest {

    private AiProperties properties;
    private MockRestServiceServer server;
    private OpenAiClient client;

    @BeforeEach
    void setUp() {
        properties = new AiProperties();
        properties.getOpenai().setApiKey("sk-test");
        properties.getOpenai().setBaseUrl("https://api.example.test/v1/");
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        client = new OpenAiClient(properties, new ObjectMapper(), builder.build());
    }

    @Test
    void chatSendsJsonModeRequestAndReadsUsage() {
        server.expect(requestTo("https://api.example.test/v1/chat/completions"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer sk-test"))
                .andExpect(jsonPath("$.model").value("gpt-4o-mini"))
                .andExpect(jsonPath("$.response_format.type").value("json_object"))
                .andExpect(jsonPath("$.max_tokens").value(800))
                .andExpect(jsonPath("$.messages[0].role").value("system"))
                .andExpect(jsonPath("$.messages[1].content").value("Xin chào"))
                .andRespond(withSuccess("""
                        {"model":"gpt-4o-mini-2024-07-18","choices":[{"message":{"content":"{\\"reply\\":\\"Chào em\\"}"},"finish_reason":"stop"}],
                         "usage":{"prompt_tokens":42,"completion_tokens":7}}
                        """, MediaType.APPLICATION_JSON));

        OpenAiClient.ChatResult r = client.chat(List.of(
                OpenAiClient.Message.system("Bạn là gia sư"), OpenAiClient.Message.user("Xin chào")), true);

        assertEquals("{\"reply\":\"Chào em\"}", r.content());
        assertEquals(42, r.promptTokens());
        assertEquals(7, r.completionTokens());
        assertEquals("gpt-4o-mini-2024-07-18", r.model());
        server.verify();
    }

    @Test
    void retriesOnceAfterServerError() {
        server.expect(requestTo("https://api.example.test/v1/chat/completions"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        server.expect(requestTo("https://api.example.test/v1/chat/completions"))
                .andRespond(withSuccess("""
                        {"choices":[{"message":{"content":"ok"}}],"usage":{"prompt_tokens":1,"completion_tokens":1}}
                        """, MediaType.APPLICATION_JSON));

        assertEquals("ok", client.chat(List.of(OpenAiClient.Message.user("hi")), false).content());
        server.verify();
    }

    @Test
    void doesNotRetryOnUnauthorized() {
        server.expect(requestTo("https://api.example.test/v1/chat/completions"))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED).body("{\"error\":{\"message\":\"Incorrect API key sk-test\"}}"));

        OpenAiClient.LlmException ex = assertThrows(OpenAiClient.LlmException.class,
                () -> client.chat(List.of(OpenAiClient.Message.user("hi")), false));
        assertEquals("OpenAI trả về HTTP 401", ex.getMessage());
        server.verify();
    }

    @Test
    void embedOrdersVectorsByIndex() {
        server.expect(requestTo("https://api.example.test/v1/embeddings"))
                .andExpect(jsonPath("$.model").value("text-embedding-3-small"))
                .andExpect(jsonPath("$.input[1]").value("b"))
                .andRespond(withSuccess("""
                        {"data":[{"index":1,"embedding":[0.0,1.0]},{"index":0,"embedding":[1.0,0.0]}],
                         "usage":{"prompt_tokens":2}}
                        """, MediaType.APPLICATION_JSON));

        OpenAiClient.EmbeddingResult r = client.embed(List.of("a", "b"));

        assertArrayEquals(new float[]{1f, 0f}, r.vectors().get(0));
        assertArrayEquals(new float[]{0f, 1f}, r.vectors().get(1));
        assertEquals(2, r.promptTokens());
    }

    @Test
    void refusesToCallWithoutKey() {
        properties.getOpenai().setApiKey("mock-key");
        assertFalse(client.isConfigured());
        assertThrows(OpenAiClient.LlmException.class, () -> client.chat(List.of(OpenAiClient.Message.user("hi")), false));
    }
}
