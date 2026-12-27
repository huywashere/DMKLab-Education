package com.example.learning.platform.contact;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ContactMessageRepository extends JpaRepository<ContactMessage, UUID> {

    List<ContactMessage> findAllByOrderByCreatedAtDesc(Pageable page);

    List<ContactMessage> findByStatusOrderByCreatedAtDesc(String status, Pageable page);

    long countByStatus(String status);
}
