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
    void chatStreamPassesEachPieceOnAndReadsGroqUsage() {
        server.expect(requestTo("https://api.example.test/v1/chat/completions"))
                .andExpect(jsonPath("$.stream").value(true))
                .andExpect(jsonPath("$.response_format.type").value("json_object"))
                .andRespond(withSuccess("""
                        data: {"model":"m1","choices":[{"delta":{"role":"assistant"}}]}

                        data: {"model":"m1","choices":[{"delta":{"content":"{\\"reply\\":"}}]}

                        : keep-alive
                        data: {"model":"m1","choices":[{"delta":{"content":"\\"Chào em\\"}"}}],"x_groq":{"usage":{"prompt_tokens":30,"completion_tokens":6}}}

                        data: [DONE]

                        """, MediaType.TEXT_EVENT_STREAM));
        List<String> pieces = new java.util.ArrayList<>();

        OpenAiClient.ChatResult r = client.chatStream(properties.getOpenai(),
                List.of(OpenAiClient.Message.user("Xin chào")), true, pieces::add);

        assertEquals(List.of("{\"reply\":", "\"Chào em\"}"), pieces);
        assertEquals("{\"reply\":\"Chào em\"}", r.content());
        assertEquals(30, r.promptTokens());
        assertEquals(6, r.completionTokens());
        assertEquals("m1", r.model());
        server.verify();
    }

    @Test
    void chatStreamReportsHttpErrorsWithStatus() {
        server.expect(requestTo("https://api.example.test/v1/chat/completions"))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST));

        OpenAiClient.LlmException e = assertThrows(OpenAiClient.LlmException.class, () -> client.chatStream(
                properties.getOpenai(), List.of(OpenAiClient.Message.user("x")), true, s -> { }));

        assertTrue(e.getCause() instanceof org.springframework.web.client.RestClientResponseException r
                && r.getStatusCode().value() == 400);
    }

    @Test
    void mergesAllSystemMessagesIntoOneBecauseGeminiKeepsOnlyTheLast() {
        server.expect(requestTo("https://api.example.test/v1/chat/completions"))
                .andExpect(jsonPath("$.messages.length()").value(3))
                .andExpect(jsonPath("$.messages[0].role").value("system"))
                .andExpect(jsonPath("$.messages[0].content").value("Quy tắc\n\nChủ đề"))
                .andExpect(jsonPath("$.messages[1].role").value("assistant"))
                .andExpect(jsonPath("$.messages[2].content").value("Câu hỏi"))
                .andRespond(withSuccess("""
                        {"choices":[{"message":{"content":"ok"}}],"usage":{"prompt_tokens":1,"completion_tokens":1}}
                        """, MediaType.APPLICATION_JSON));

        client.chat(List.of(OpenAiClient.Message.system("Quy tắc"), OpenAiClient.Message.system("Chủ đề"),
                OpenAiClient.Message.assistant("Chào em"), OpenAiClient.Message.user("Câu hỏi")), true);
        server.verify();
    }

    @Test
    void sendsImageAsTextPlusImageUrlParts() {
        server.expect(requestTo("https://api.example.test/v1/chat/completions"))
                .andExpect(jsonPath("$.messages[1].content[0].type").value("text"))
                .andExpect(jsonPath("$.messages[1].content[0].text").value("Bài này làm sao?"))
                .andExpect(jsonPath("$.messages[1].content[1].type").value("image_url"))
                .andExpect(jsonPath("$.messages[1].content[1].image_url.url").value("data:image/png;base64,AAAA"))
                .andRespond(withSuccess("""
                        {"choices":[{"message":{"content":"ok"}}],"usage":{"prompt_tokens":1,"completion_tokens":1}}
                        """, MediaType.APPLICATION_JSON));

        client.chat(List.of(OpenAiClient.Message.system("Quy tắc"),
                OpenAiClient.Message.userWithImage("Bài này làm sao?", "data:image/png;base64,AAAA")), true);
        server.verify();
    }

    @Test
    void readPdfSendsThePdfAsDataUrlToTheOcrModel() {
        properties.getOpenai().setOcrModel("gemini-2.5-flash-lite");
        server.expect(requestTo("https://api.example.test/v1/chat/completions"))
                .andExpect(jsonPath("$.model").value("gemini-2.5-flash-lite"))
                .andExpect(jsonPath("$.temperature").value(0))
                .andExpect(jsonPath("$.max_tokens").value(60000))
                .andExpect(jsonPath("$.messages[0].content[0].text").value(OpenAiClient.OCR_PROMPT))
                .andExpect(jsonPath("$.messages[0].content[1].image_url.url").value("data:application/pdf;base64,JVBERg=="))
                .andRespond(withSuccess("""
                        {"choices":[{"message":{"content":"Bài 1. Quang hợp"}}],"usage":{"prompt_tokens":258,"completion_tokens":5}}
                        """, MediaType.APPLICATION_JSON));

        OpenAiClient.ChatResult r = client.readPdf(properties.getOpenai(), "%PDF".getBytes());

        assertEquals("Bài 1. Quang hợp", r.content());
        assertEquals("gemini-2.5-flash-lite", r.model());
        assertEquals(258, r.promptTokens());
        server.verify();
    }

    @Test
    void doesNotRetryAServerErrorThatTookLong() {
        client.slowFailureNanos = 0; // mọi lỗi đều coi là tới chậm
        server.expect(requestTo("https://api.example.test/v1/chat/completions"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        assertThrows(OpenAiClient.LlmException.class, () -> client.chat(List.of(OpenAiClient.Message.user("hi")), false));
        server.verify(); // chỉ một request, không thử lại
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
                .andExpect(jsonPath("$.dimensions").value(768))
                .andExpect(jsonPath("$.input[1]").value("b"))
                .andRespond(withSuccess("""
                        {"data":[{"index":1,"embedding":[0.0,1.0]},{"index":0,"embedding":[1.0,0.0]}],
                         "usage":{"prompt_tokens":2}}
                        """, MediaType.APPLICATION_JSON));

        OpenAiClient.EmbeddingResult r = client.embed(List.of("a", "b"));

        assertArrayEquals(new float[]{1f, 0f}, r.vectors().get(0));
        assertArrayEquals(new float[]{0f, 1f}, r.vectors().get(1));
        assertEquals(2, r.promptTokens());
        assertEquals("text-embedding-3-small@768", r.model());
    }

    @Test
    void embedAcceptsGeminiStyleResponseWithoutIndexOrUsage() {
        server.expect(requestTo("https://api.example.test/v1/embeddings"))
                .andRespond(withSuccess("""
                        {"data":[{"embedding":[1.0,0.0]},{"embedding":[0.0,1.0]}]}
                        """, MediaType.APPLICATION_JSON));

        OpenAiClient.EmbeddingResult r = client.embed(List.of("abcdefgh", "abcd"));

        assertArrayEquals(new float[]{1f, 0f}, r.vectors().get(0));
        assertArrayEquals(new float[]{0f, 1f}, r.vectors().get(1));
        assertEquals(3, r.promptTokens()); // 12 ký tự / 4: ước lượng để vẫn tính được chi phí
    }

    @Test
    void refusesToCallWithoutKey() {
        properties.getOpenai().setApiKey("mock-key");
        assertFalse(client.isConfigured());
        assertThrows(OpenAiClient.LlmException.class, () -> client.chat(List.of(OpenAiClient.Message.user("hi")), false));
    }
}
