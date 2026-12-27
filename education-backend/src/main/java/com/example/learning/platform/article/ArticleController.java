package com.example.learning.platform.article;

import com.example.learning.platform.api.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

import static org.springframework.http.HttpStatus.NOT_FOUND;

/** Bài viết công khai: danh sách bài đã xuất bản (không kèm nội dung) và một bài theo slug. */
@RestController
@RequestMapping("/api/v1/public/articles")
@RequiredArgsConstructor
public class ArticleController {

    private static final int MAX_LIMIT = 100;

    private final ArticleRepository articles;

    public record ArticleSummary(String id, String slug, String title, String excerpt, String category, String coverUrl,
                                 String authorName, int readMinutes, Instant publishedAt) {
        static ArticleSummary of(Article a) {
            return new ArticleSummary(a.getId().toString(), a.getSlug(), a.getTitle(), a.getExcerpt(), a.getCategory(),
                    a.getCoverUrl(), a.getAuthorName(), a.getReadMinutes(), a.getPublishedAt());
        }
    }

    public record ArticleDetail(ArticleSummary summary, String content) {}

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<List<ArticleSummary>>> list(@RequestParam(name = "limit", defaultValue = "50") int limit) {
        int size = Math.max(1, Math.min(limit, MAX_LIMIT));
        List<ArticleSummary> items = articles.findByStatusOrderByPublishedAtDesc("PUBLISHED", PageRequest.of(0, size))
                .stream().map(ArticleSummary::of).toList();
        return ResponseEntity.ok(ApiResponse.success(items));
    }

    @GetMapping("/{slug}")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<ArticleDetail>> get(@PathVariable String slug) {
        Article a = articles.findBySlugAndStatus(slug, "PUBLISHED")
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Không tìm thấy bài viết"));
        return ResponseEntity.ok(ApiResponse.success(new ArticleDetail(ArticleSummary.of(a), a.getContent())));
    }
}
