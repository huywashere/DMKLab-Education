package com.example.learning.platform.article;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ArticleRepository extends JpaRepository<Article, UUID> {

    List<Article> findByStatusOrderByPublishedAtDesc(String status, Pageable page);

    Optional<Article> findBySlugAndStatus(String slug, String status);

    List<Article> findAllByOrderByUpdatedAtDesc(Pageable page);

    boolean existsBySlug(String slug);
}
