package com.example.learning.ai.knowledge;

import com.example.learning.audit.service.AuditService;
import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Quản lý kho tri thức của gia sư AI. Nằm dưới /api/v1/admin/** nên chỉ ADMIN truy cập. */
@RestController
@RequestMapping("/api/v1/admin/knowledge")
@RequiredArgsConstructor
@Tag(name = "AI Knowledge Base", description = "Nạp tài liệu và bài học để gia sư AI trả lời theo chủ đề (RAG)")
public class KnowledgeController {

    private final KnowledgeService knowledgeService;
    private final AuditService auditService;

    @GetMapping("/documents")
    @Operation(summary = "Danh sách tài liệu trong kho tri thức", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<List<KnowledgeService.DocumentView>>> list() {
        return ResponseEntity.ok(ApiResponse.success(knowledgeService.listDocuments()));
    }

    @GetMapping("/topics")
    @Operation(summary = "Danh sách chủ đề (môn học theo khối lớp) để gắn tài liệu", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<List<KnowledgeService.TopicView>>> topics() {
        return ResponseEntity.ok(ApiResponse.success(knowledgeService.listTopics()));
    }

    @PostMapping(value = "/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Nạp tài liệu PDF/.txt/.md vào kho tri thức (tối đa 10 MB)", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<KnowledgeService.DocumentView>> upload(
            @RequestPart("file") MultipartFile file,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "subjectId", required = false) UUID subjectId,
            @RequestParam(value = "gradeLevel", required = false) Integer gradeLevel,
            @AuthenticationPrincipal UserPrincipal principal) throws IOException {
        KnowledgeService.DocumentView doc = knowledgeService.ingestUpload(
                file.getOriginalFilename(), file.getBytes(), title, subjectId, gradeLevel, principal.getId());
        auditService.logAction(principal.getId(), "KNOWLEDGE_DOCUMENT_UPLOAD", "KNOWLEDGE_DOCUMENT", doc.id().toString(),
                "Nạp tài liệu '" + doc.title() + "' (" + doc.chunkCount() + " đoạn)", com.example.learning.platform.security.ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Đã nạp tài liệu vào kho tri thức", doc));
    }

    @DeleteMapping("/documents/{id}")
    @Operation(summary = "Xóa tài liệu khỏi kho tri thức", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<String>> delete(@PathVariable UUID id, @AuthenticationPrincipal UserPrincipal principal) {
        knowledgeService.deleteDocument(id);
        auditService.logAction(principal.getId(), "KNOWLEDGE_DOCUMENT_DELETE", "KNOWLEDGE_DOCUMENT", id.toString(),
                "Xóa tài liệu khỏi kho tri thức", com.example.learning.platform.security.ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Đã xóa tài liệu"));
    }

    @PostMapping("/sync-lessons")
    @Operation(summary = "Đồng bộ nội dung các bài học đã xuất bản vào kho tri thức", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<KnowledgeService.SyncResult>> syncLessons(@AuthenticationPrincipal UserPrincipal principal) {
        KnowledgeService.SyncResult result = knowledgeService.syncLessons(principal.getId());
        auditService.logAction(principal.getId(), "KNOWLEDGE_SYNC_LESSONS", "KNOWLEDGE_DOCUMENT", "LESSONS",
                "Đồng bộ " + result.lessons() + " bài học (" + result.chunks() + " đoạn)", com.example.learning.platform.security.ClientIp.current());
        return ResponseEntity.ok(ApiResponse.success("Đã đồng bộ bài học", result));
    }

    @PostMapping("/reindex")
    @Operation(summary = "Vector hóa các đoạn tài liệu chưa có embedding (tối đa 200 đoạn mỗi lần)", security = @SecurityRequirement(name = "bearerAuth"))
    public ResponseEntity<ApiResponse<Map<String, Integer>>> reindex(@AuthenticationPrincipal UserPrincipal principal) {
        int count = knowledgeService.reindexMissingEmbeddings(principal.getId());
        return ResponseEntity.ok(ApiResponse.success(Map.of("embeddedChunks", count)));
    }
}
