package com.example.learning.academics.repository;

import com.example.learning.academics.entity.Subject;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface SubjectRepository extends JpaRepository<Subject, UUID> {
    List<Subject> findByGradeIdOrderByDisplayOrderAsc(UUID gradeId);

    @Query("SELECT s FROM Subject s JOIN FETCH s.grade g ORDER BY g.displayOrder, s.displayOrder")
    List<Subject> findAllWithGrade();

    @Query("SELECT s FROM Subject s JOIN FETCH s.grade WHERE s.id = :id")
    Optional<Subject> findWithGradeById(@Param("id") UUID id);
}
