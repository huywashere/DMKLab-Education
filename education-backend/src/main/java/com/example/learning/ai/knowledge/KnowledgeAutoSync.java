package com.example.learning.ai.knowledge;

import com.example.learning.ai.config.AiProperties;
import com.example.learning.ai.llm.OpenAiClient;
import com.example.learning.platform.storage.CloudinaryDocumentSource;
import com.example.learning.platform.storage.StorageProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientResponseException;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Gia sư AI tự cập nhật kho tri thức, không cần ai bấm nút:
 * 1. nạp tài liệu (PDF/.txt/.md) mới trên Cloudinary, kể cả tệp tải thẳng trên trang Cloudinary; PDF scan thì OCR bằng Gemini;
 * 2. nạp bài học mới xuất bản;
 * 3. vector hoá các đoạn còn thiếu hoặc còn dùng model embedding cũ.
 * Tắt bằng AI_KNOWLEDGE_AUTO_SYNC=false.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.ai.knowledge.auto-sync", havingValue = "true", matchIfMissing = true)
public class KnowledgeAutoSync {

    /** Giới hạn mỗi lượt để một lần quét không tốn quá nhiều thời gian và tiền embedding. */
    static final int MAX_FILES_PER_RUN = 20;
    static final int MAX_LIST_PAGES = 10;
    /** Một lần gọi model: 64 đoạn. Nghỉ 65 giây: giới hạn 100 đoạn tính trên cửa sổ 60 giây trượt. */
    static final int REINDEX_BATCH = 64;
    /** Mỗi lượt vector hoá tối đa 8 phút, để kịp xong trước lượt sau (10 phút). */
    static final long REINDEX_TIME_BUDGET_MS = 8 * 60_000L;
    long reindexPauseMs = 65_000;

    private final KnowledgeService knowledgeService;
    private final CloudinaryDocumentSource cloudinary;
    private final StorageProperties storageProperties;
    private final AiProperties aiProperties;

    // shortcut: lỗi mạng/tạm thời chỉ nhớ trong tiến trình; khởi động lại sẽ thử lại một lần. Tệp không đọc được thì ghi vào DB.
    private final Set<String> failed = ConcurrentHashMap.newKeySet();

    @Scheduled(initialDelayString = "${app.ai.knowledge.auto-sync-initial-delay-ms:60000}",
            fixedDelayString = "${app.ai.knowledge.auto-sync-interval-ms:600000}")
    public void run() {
        try {
            int n = ingestStoredDocuments();
            if (n > 0) log.info("[KNOWLEDGE_SYNC] Đã tự nạp {} tài liệu mới từ Cloudinary", n);
        } catch (RuntimeException e) {
            log.warn("[KNOWLEDGE_SYNC] Không quét được tài liệu trên Cloudinary: {}", e.getMessage());
        }
        try {
            KnowledgeService.SyncResult r = knowledgeService.syncMissingLessons();
            if (r.lessons() > 0) log.info("[KNOWLEDGE_SYNC] Đã tự nạp {} bài học mới ({} đoạn)", r.lessons(), r.chunks());
        } catch (RuntimeException e) {
            log.warn("[KNOWLEDGE_SYNC] Không đồng bộ được bài học: {}", e.getMessage());
        }
        try {
            int total = reindex();
            if (total > 0) log.info("[KNOWLEDGE_SYNC] Đã vector hoá {} đoạn tài liệu", total);
        } catch (RuntimeException e) {
            log.warn("[KNOWLEDGE_SYNC] Không vector hoá được tài liệu: {}", e.getMessage());
        }
    }

    int ingestStoredDocuments() {
        if (!cloudinary.isEnabled()) return 0;
        long maxBytes = storageProperties.getLimits().getMaxDocumentBytes();
        int done = 0;
        for (CloudinaryDocumentSource.StoredDocument d : cloudinary.listDocuments(MAX_LIST_PAGES)) {
            if (done >= MAX_FILES_PER_RUN) break;
            // Word chỉ để học sinh tải về đọc; gia sư AI chưa đọc được nên bỏ qua, không tải về vô ích.
            if (!DocumentTextExtractor.isSupported(d.filename())) continue;
            if (d.bytes() > maxBytes || failed.contains(d.ref()) || knowledgeService.isIngested(d.ref())) continue;
            try {
                byte[] bytes = cloudinary.download(d);
                if (bytes == null || bytes.length == 0 || bytes.length > maxBytes) {
                    failed.add(d.ref());
                    continue;
                }
                knowledgeService.ingestStoredDocument(d.ref(), d.filename(), bytes);
                done++;
            } catch (IllegalArgumentException e) {
                // Tệp hỏng hoặc không có chữ (PDF scan): ghi lại để không tải lại ở các lượt sau.
                knowledgeService.recordSkippedStoredDocument(d.ref(), d.filename(), e.getMessage());
                log.warn("[KNOWLEDGE_SYNC] Bỏ qua {}: {}", d.ref(), e.getMessage());
            } catch (DataIntegrityViolationException e) {
                // Tiến trình khác vừa nạp cùng tệp (chỉ mục duy nhất trên source_ref chặn bản trùng).
            } catch (OpenAiClient.LlmException e) {
                if (!ocrRejected(e)) {
                    // Hết lượt gói miễn phí, lỗi mạng hoặc hết ngân sách: dừng lượt này, lượt sau OCR tiếp.
                    log.warn("[KNOWLEDGE_SYNC] Tạm dừng OCR ở {}: {}", d.ref(), e.getMessage());
                    break;
                }
                knowledgeService.recordSkippedStoredDocument(d.ref(), d.filename(), "OCR lỗi: " + e.getMessage());
                log.warn("[KNOWLEDGE_SYNC] Bỏ qua {}: OCR lỗi: {}", d.ref(), e.getMessage());
            } catch (RuntimeException e) {
                failed.add(d.ref());
                log.warn("[KNOWLEDGE_SYNC] Bỏ qua {}: {}", d.ref(), e.getMessage());
            }
        }
        return done;
    }

    /** Lỗi do chính tệp, thử lại cũng vậy: model trả rỗng (vd từ chối chép) hoặc HTTP 400/413 (tệp quá lớn, hỏng). */
    static boolean ocrRejected(OpenAiClient.LlmException e) {
        if (e.getCause() == null) return true;
        return e.getCause() instanceof RestClientResponseException r
                && (r.getStatusCode().value() == 400 || r.getStatusCode().value() == 413);
    }

    /**
     * Vector hoá dần, chậm vừa đủ để không vượt giới hạn của gói miễn phí Gemini (100 đoạn/phút, mỗi đoạn tính một lượt).
     * Model từ chối (vd hết lượt trong ngày) thì dừng, lượt sau thử tiếp.
     */
    int reindex() {
        if (aiProperties.embedder() == null) return 0;
        int total = 0;
        long deadline = System.currentTimeMillis() + REINDEX_TIME_BUDGET_MS;
        while (System.currentTimeMillis() < deadline) {
            int n = knowledgeService.reindexMissingEmbeddings(null, REINDEX_BATCH);
            total += n;
            if (n < REINDEX_BATCH) break;
            try {
                Thread.sleep(reindexPauseMs);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                break;
            }
        }
        return total;
    }

}
