package com.example.learning.platform.article;

import com.example.learning.audit.service.AuditService;
import com.example.learning.platform.api.ApiResponse;
import com.example.learning.platform.security.ClientIp;
import com.example.learning.platform.security.UserPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.NOT_FOUND;

/** Soạn bài viết blog trong trang quản trị: xem tất cả (cả bản nháp), tạo, sửa, xoá. */
@RestController
@RequestMapping("/api/v1/admin/articles")
@PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
@RequiredArgsConstructor
public class ArticleAdminController {

    private static final int PAGE_SIZE = 200;
    // Ảnh bìa chỉ nhận https hoặc đường dẫn nội bộ "/...", để không lọt javascript: hay data: vào thuộc tính src.
    private static final Pattern COVER_URL = Pattern.compile("^(https://|/(?!/))\\S+$");

    private final ArticleRepository articles;
    private final AuditService auditService;

    public record ArticleInput(
            @NotBlank(message = "Tiêu đề không được để trống") @Size(max = 200, message = "Tiêu đề tối đa 200 ký tự") String title,
            @NotBlank(message = "Tóm tắt không được để trống") @Size(max = 500, message = "Tóm tắt tối đa 500 ký tự") String excerpt,
            @NotBlank(message = "Nội dung không được để trống") @Size(max = 50000, message = "Nội dung tối đa 50.000 ký tự") String content,
            @NotBlank String category,
            @Size(max = 500, message = "Đường dẫn ảnh tối đa 500 ký tự") String coverUrl,
            @NotBlank(message = "Tên tác giả không được để trống") @Size(max = 100, message = "Tên tác giả tối đa 100 ký tự") String authorName,
            @NotBlank String status) {}

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<List<Article>>> list() {
        return ResponseEntity.ok(ApiResponse.success(articles.findAllByOrderByUpdatedAtDesc(PageRequest.of(0, PAGE_SIZE))));
    }

    @PostMapping
    @Transactional
    public ResponseEntity<ApiResponse<Article>> create(@Valid @RequestBody ArticleInput input,
                                                       @AuthenticationPrincipal UserPrincipal principal) {
        Article a = new Article();
        a.setSlug(uniqueSlug(input.title()));
        a.setCreatedBy(principal != null ? principal.getId() : null);
        apply(a, input);
        Article saved = articles.save(a);
        audit(principal, "ARTICLE_CREATE", saved, "Tạo bài viết: " + saved.getTitle());
        return ResponseEntity.ok(ApiResponse.success(saved));
    }

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<ApiResponse<Article>> update(@PathVariable UUID id, @Valid @RequestBody ArticleInput input,
                                                       @AuthenticationPrincipal UserPrincipal principal) {
        Article a = articles.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy bài viết"));
        apply(a, input);
        Article saved = articles.save(a);
        audit(principal, "ARTICLE_UPDATE", saved, "Sửa bài viết: " + saved.getTitle());
        return ResponseEntity.ok(ApiResponse.success(saved));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id, @AuthenticationPrincipal UserPrincipal principal) {
        Article a = articles.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy bài viết"));
        articles.delete(a);
        audit(principal, "ARTICLE_DELETE", a, "Xoá bài viết: " + a.getTitle());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    private void apply(Article a, ArticleInput in) {
        String category = in.category().trim().toLowerCase(Locale.ROOT);
        if (!Article.CATEGORIES.contains(category)) {
            throw new ResponseStatusException(BAD_REQUEST, "Chuyên mục phải là math, ai, skills hoặc parents");
        }
        String status = in.status().trim().toUpperCase(Locale.ROOT);
        if (!Article.STATUSES.contains(status)) {
            throw new ResponseStatusException(BAD_REQUEST, "Trạng thái phải là DRAFT hoặc PUBLISHED");
        }
        String cover = in.coverUrl() == null || in.coverUrl().isBlank() ? null : in.coverUrl().trim();
        if (cover != null && !COVER_URL.matcher(cover).matches()) {
            throw new ResponseStatusException(BAD_REQUEST, "Ảnh bìa phải là đường dẫn https:// hoặc ảnh trong web (/...)");
        }
        a.setTitle(in.title().trim());
        a.setExcerpt(in.excerpt().trim());
        a.setContent(in.content().strip());
        a.setCategory(category);
        a.setCoverUrl(cover);
        a.setAuthorName(in.authorName().trim());
        a.setReadMinutes(readMinutes(a.getContent()));
        // Ngày xuất bản giữ nguyên khi sửa bài đã đăng; chuyển về nháp thì xoá để lần đăng sau lấy ngày mới.
        if ("PUBLISHED".equals(status) && a.getPublishedAt() == null) a.setPublishedAt(Instant.now());
        if ("DRAFT".equals(status)) a.setPublishedAt(null);
        a.setStatus(status);
        a.setUpdatedAt(Instant.now());
    }

    private String uniqueSlug(String title) {
        String base = slugify(title);
        String slug = base;
        for (int n = 2; articles.existsBySlug(slug); n++) slug = base + "-" + n;
        return slug;
    }

    /** "Học Toán lớp 6: Đại số!" → "hoc-toan-lop-6-dai-so"; chuỗi không còn chữ/số thì trả "bai-viet". */
    static String slugify(String title) {
        String s = Normalizer.normalize(title.replace('đ', 'd').replace('Đ', 'D'), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-+|-+$)", "");
        if (s.length() > 120) s = s.substring(0, 120).replaceAll("-+$", "");
        return s.isEmpty() ? "bai-viet" : s;
    }

    /** Khoảng 200 từ mỗi phút đọc, tối thiểu 1 phút. */
    static int readMinutes(String content) {
        String trimmed = content.strip();
        int words = trimmed.isEmpty() ? 0 : trimmed.split("\\s+").length;
        return Math.max(1, (int) Math.ceil(words / 200.0));
    }

    private void audit(UserPrincipal principal, String action, Article a, String details) {
        if (principal != null) {
            auditService.logAction(principal.getId(), action, "ARTICLE", a.getId().toString(), details, ClientIp.current());
        }
    }
}
