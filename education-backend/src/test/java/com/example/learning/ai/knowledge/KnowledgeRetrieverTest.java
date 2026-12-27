package com.example.learning.ai.knowledge;

import com.example.learning.ai.config.AiProperties;
import com.example.learning.ai.llm.OpenAiClient;
import com.example.learning.ai.usage.AiUsageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class KnowledgeRetrieverTest {

    private final KnowledgeChunkRepository chunkRepository = mock(KnowledgeChunkRepository.class);
    private final KnowledgeDocumentRepository documentRepository = mock(KnowledgeDocumentRepository.class);
    private final OpenAiClient openAiClient = mock(OpenAiClient.class);
    private final AiUsageService usageService = mock(AiUsageService.class);
    private final AiProperties properties = new AiProperties();
    private final PgVectorStore pgVector = mock(PgVectorStore.class);
    private final KnowledgeRetriever retriever =
            new KnowledgeRetriever(chunkRepository, documentRepository, openAiClient, usageService, properties, pgVector);
    private static final String OPENAI_TAG = "text-embedding-3-small@768";

    private final UUID docId = UUID.randomUUID();
    private final UUID subjectId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        when(documentRepository.findAllById(any())).thenReturn(List.of(
                KnowledgeDocument.builder().id(docId).title("SGK Toán 4").sourceType("UPLOAD").build()));
    }

    @SuppressWarnings("unchecked")
    private void candidates(KnowledgeChunk... chunks) {
        when(chunkRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(chunks)));
    }

    @Test
    void keywordSearchMatchesQuestionTypedWithoutDiacritics() {
        KnowledgeChunk fractions = chunk("Phân số gồm tử số và mẫu số. Mẫu số cho biết đơn vị được chia thành mấy phần.", null);
        KnowledgeChunk geometry = chunk("Hình vuông có bốn cạnh bằng nhau.", null);
        candidates(fractions, geometry);

        List<KnowledgeRetriever.RetrievedChunk> res = retriever.retrieve("mau so la gi",
                new KnowledgeRetriever.Scope(null, subjectId, 4), UUID.randomUUID());

        assertEquals(1, res.size());
        assertEquals(fractions.getId(), res.get(0).chunkId());
        assertEquals("KEYWORD", res.get(0).method());
        assertEquals("SGK Toán 4", res.get(0).documentTitle());
        verify(openAiClient, never()).embed(any(), any());
    }

    @Test
    void semanticSearchRanksByCosineAndRecordsUsage() {
        KnowledgeChunk near = chunk("Đoạn gần nghĩa", new float[]{1f, 0f});
        KnowledgeChunk far = chunk("Đoạn khác nghĩa", new float[]{0f, 1f});
        KnowledgeChunk mid = chunk("Đoạn hơi gần", new float[]{0.8f, 0.6f});
        candidates(far, mid, near);
        withOpenAiKey();
        when(openAiClient.embed(any(), eq(List.of("câu hỏi")))).thenReturn(
                new OpenAiClient.EmbeddingResult(List.of(new float[]{1f, 0f}), 3, OPENAI_TAG));
        UUID userId = UUID.randomUUID();

        List<KnowledgeRetriever.RetrievedChunk> res = retriever.retrieve("câu hỏi", KnowledgeRetriever.Scope.everything(), userId);

        // "far" có cosine 0 < minScore 0.25 nên bị loại
        assertEquals(2, res.size());
        assertEquals(near.getId(), res.get(0).chunkId());
        assertEquals(mid.getId(), res.get(1).chunkId());
        assertEquals("SEMANTIC", res.get(0).method());
        verify(usageService).recordEmbedding(userId, properties.getOpenai(), OPENAI_TAG, 3);
    }

    @Test
    void fallsBackToKeywordsWhenEmbeddingCallFails() {
        KnowledgeChunk c = chunk("Phân số gồm tử số và mẫu số.", new float[]{1f, 0f});
        candidates(c);
        withOpenAiKey();
        when(openAiClient.embed(any(), any())).thenThrow(new OpenAiClient.LlmException("HTTP 500", null));

        List<KnowledgeRetriever.RetrievedChunk> res = retriever.retrieve("tử số", KnowledgeRetriever.Scope.everything(), null);

        assertEquals(1, res.size());
        assertEquals("KEYWORD", res.get(0).method());
    }

    @Test
    void ignoresVectorsFromAnotherEmbeddingModel() {
        KnowledgeChunk c = chunk("Phân số", new float[]{1f, 0f});
        c.setEmbeddingModel("old-model");
        candidates(c);
        withOpenAiKey();

        retriever.retrieve("phân số", KnowledgeRetriever.Scope.everything(), null);

        verify(openAiClient, never()).embed(any(), any());
    }

    @Test
    void usesGeminiVectorsWhenThereIsNoOpenAiKey() {
        AiProperties.Provider gemini = new AiProperties.Provider();
        gemini.setApiKey("g-key"); gemini.setBaseUrl("https://gemini.test"); gemini.setModel("gemini-2.5-flash");
        gemini.setEmbeddingModel("gemini-embedding-001");
        properties.getProviders().put("gemini", gemini);
        KnowledgeChunk c = chunk("Phân số", new float[]{1f, 0f});
        c.setEmbeddingModel("gemini-embedding-001");
        candidates(c);
        when(openAiClient.embed(eq(gemini), any())).thenReturn(
                new OpenAiClient.EmbeddingResult(List.of(new float[]{1f, 0f}), 2, "gemini-embedding-001"));

        List<KnowledgeRetriever.RetrievedChunk> res = retriever.retrieve("phân số", KnowledgeRetriever.Scope.everything(), null);

        assertEquals("SEMANTIC", res.get(0).method());
    }

    @Test
    void withPgVectorAsksTheDatabaseInsteadOfLoadingAllVectors() {
        withOpenAiKey();
        when(pgVector.enabled()).thenReturn(true);
        KnowledgeChunk near = chunk("Đoạn gần nghĩa", new float[]{1f, 0f});
        KnowledgeChunk far = chunk("Đoạn xa", new float[]{0f, 1f});
        when(openAiClient.embed(any(), any())).thenReturn(
                new OpenAiClient.EmbeddingResult(List.of(new float[]{1f, 0f}), 3, OPENAI_TAG));
        when(pgVector.nearest(any(), eq(OPENAI_TAG), any(), anyInt())).thenReturn(List.of(
                new PgVectorStore.Hit(near.getId(), 0.9), new PgVectorStore.Hit(far.getId(), 0.1)));
        when(chunkRepository.findAllById(any())).thenReturn(List.of(near));
        candidates(); // không còn đoạn nào chưa vector hoá

        List<KnowledgeRetriever.RetrievedChunk> res = retriever.retrieve("câu hỏi", KnowledgeRetriever.Scope.everything(), null);

        assertEquals(1, res.size()); // "far" dưới minScore
        assertEquals(near.getId(), res.get(0).chunkId());
        assertEquals("SEMANTIC", res.get(0).method());
        // Chỉ hỏi DB một lần, cho các đoạn chưa có vector; vector thì Postgres so qua chỉ mục.
        verify(chunkRepository, times(1)).findAll(any(Specification.class), any(Pageable.class));
    }

    @Test
    void chunksNotYetEmbeddedAreFoundByKeywordAlongsideSemanticHits() {
        withOpenAiKey();
        when(pgVector.enabled()).thenReturn(true);
        KnowledgeChunk near = chunk("Đoạn gần nghĩa", new float[]{1f, 0f});
        KnowledgeChunk pending = chunk("Hoá trị của nitrogen trong ammonia là III.", null);
        KnowledgeChunk weak = chunk("Ammonia có mùi khai.", null);
        when(openAiClient.embed(any(), any())).thenReturn(
                new OpenAiClient.EmbeddingResult(List.of(new float[]{1f, 0f}), 3, OPENAI_TAG));
        when(pgVector.nearest(any(), eq(OPENAI_TAG), any(), anyInt())).thenReturn(List.of(new PgVectorStore.Hit(near.getId(), 0.9)));
        when(chunkRepository.findAllById(any())).thenReturn(List.of(near));
        candidates(pending, weak);

        List<KnowledgeRetriever.RetrievedChunk> res = retriever.retrieve("hoá trị nitrogen ammonia",
                KnowledgeRetriever.Scope.everything(), null);

        // "weak" chỉ khớp 1/3 từ: khi đã có kết quả theo nghĩa thì không đủ để chen vào.
        assertEquals(List.of(near.getId(), pending.getId()), res.stream().map(KnowledgeRetriever.RetrievedChunk::chunkId).toList());
        assertEquals(List.of("SEMANTIC", "KEYWORD"), res.stream().map(KnowledgeRetriever.RetrievedChunk::method).toList());
    }

    private void withOpenAiKey() {
        properties.getOpenai().setApiKey("sk-test");
    }

    private KnowledgeChunk chunk(String content, float[] vector) {
        return KnowledgeChunk.builder()
                .id(UUID.randomUUID()).documentId(docId).chunkIndex(0).content(content)
                .embedding(vector == null ? null : VectorCodec.encode(vector))
                .embeddingModel(vector == null ? null : OPENAI_TAG)
                .subjectId(subjectId).gradeLevel(4)
                .build();
    }
}
