package com.example.learning.ai.knowledge;

import com.example.learning.ai.config.AiProperties;
import com.example.learning.ai.llm.OpenAiClient;
import com.example.learning.platform.storage.CloudinaryDocumentSource;
import com.example.learning.platform.storage.StorageProperties;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class KnowledgeAutoSyncTest {

    private final KnowledgeService knowledge = mock(KnowledgeService.class);
    private final CloudinaryDocumentSource cloudinary = mock(CloudinaryDocumentSource.class);
    private final KnowledgeAutoSync sync =
            new KnowledgeAutoSync(knowledge, cloudinary, new StorageProperties(), new AiProperties());

    private static CloudinaryDocumentSource.StoredDocument doc(String id, long bytes) {
        return new CloudinaryDocumentSource.StoredDocument("image/" + id, "image", id, "pdf", id + ".pdf", bytes, "https://x/" + id);
    }

    @Test
    void ingestsOnlyNewFilesAndRemembersBrokenOnes() {
        CloudinaryDocumentSource.StoredDocument known = doc("da-nap", 100);
        CloudinaryDocumentSource.StoredDocument fresh = doc("moi", 100);
        CloudinaryDocumentSource.StoredDocument broken = doc("hong", 100);
        CloudinaryDocumentSource.StoredDocument scan = doc("scan", 100);
        CloudinaryDocumentSource.StoredDocument huge = doc("qua-lon", 50L * 1024 * 1024);
        when(cloudinary.isEnabled()).thenReturn(true);
        when(cloudinary.listDocuments(anyInt())).thenReturn(List.of(known, fresh, broken, scan, huge));
        when(knowledge.isIngested("image/da-nap")).thenReturn(true);
        when(cloudinary.download(fresh)).thenReturn("%PDF".getBytes());
        when(cloudinary.download(broken)).thenThrow(new IllegalStateException("mạng lỗi"));
        when(cloudinary.download(scan)).thenReturn("%PDF".getBytes());
        when(knowledge.ingestStoredDocument(eq("image/scan"), any(), any()))
                .thenThrow(new IllegalArgumentException("PDF này không có chữ"));

        assertEquals(1, sync.ingestStoredDocuments());
        verify(knowledge).ingestStoredDocument("image/moi", "moi.pdf", "%PDF".getBytes());
        verify(cloudinary, never()).download(known);
        verify(cloudinary, never()).download(huge);
        // Tệp không có chữ được ghi vào DB để các lượt sau (kể cả sau khi khởi động lại) không tải lại.
        verify(knowledge).recordSkippedStoredDocument("image/scan", "scan.pdf", "PDF này không có chữ");

        // Lỗi tạm thời: trong cùng tiến trình, lượt sau không tải lại.
        sync.ingestStoredDocuments();
        verify(cloudinary, times(1)).download(broken);
    }

    @Test
    void ocrRefusalIsRecordedButRateLimitStopsTheRunWithoutMarkingTheFile() {
        CloudinaryDocumentSource.StoredDocument refused = doc("tu-choi", 100);
        CloudinaryDocumentSource.StoredDocument limited = doc("het-luot", 100);
        CloudinaryDocumentSource.StoredDocument later = doc("sau", 100);
        when(cloudinary.isEnabled()).thenReturn(true);
        when(cloudinary.listDocuments(anyInt())).thenReturn(List.of(refused, limited, later));
        when(cloudinary.download(any())).thenReturn("%PDF".getBytes());
        when(knowledge.ingestStoredDocument(eq("image/tu-choi"), any(), any()))
                .thenThrow(new OpenAiClient.LlmException("rỗng", null));
        when(knowledge.ingestStoredDocument(eq("image/het-luot"), any(), any()))
                .thenThrow(new OpenAiClient.LlmException("HTTP 429", HttpClientErrorException.create(
                        HttpStatus.TOO_MANY_REQUESTS, "", HttpHeaders.EMPTY, new byte[0], null)));

        assertEquals(0, sync.ingestStoredDocuments());
        verify(knowledge).recordSkippedStoredDocument("image/tu-choi", "tu-choi.pdf", "OCR lỗi: rỗng");
        verify(knowledge, never()).recordSkippedStoredDocument(eq("image/het-luot"), any(), any());
        verify(cloudinary, never()).download(later);

        // Lượt sau thử lại tệp bị giới hạn lượt.
        sync.ingestStoredDocuments();
        verify(cloudinary, times(2)).download(limited);
    }

    @Test
    void embedsInPacedBatchesUntilNothingIsLeftOrTheModelRefuses() {
        AiProperties ai = new AiProperties();
        ai.getOpenai().setApiKey("sk-test");
        KnowledgeAutoSync paced = new KnowledgeAutoSync(knowledge, cloudinary, new StorageProperties(), ai);
        paced.reindexPauseMs = 0;
        when(knowledge.reindexMissingEmbeddings(null, KnowledgeAutoSync.REINDEX_BATCH)).thenReturn(64, 64, 10);

        assertEquals(138, paced.reindex());
        verify(knowledge, times(3)).reindexMissingEmbeddings(null, KnowledgeAutoSync.REINDEX_BATCH);

        // Không có model tạo vector thì không gọi.
        assertEquals(0, sync.reindex());
    }

    @Test
    void doesNothingWhenCloudinaryIsOff() {
        when(cloudinary.isEnabled()).thenReturn(false);
        assertEquals(0, sync.ingestStoredDocuments());
        verify(cloudinary, never()).listDocuments(anyInt());
    }
}
