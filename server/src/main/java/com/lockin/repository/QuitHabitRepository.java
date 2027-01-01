package com.lockin.repository;

import com.lockin.entity.QuitHabitEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface QuitHabitRepository extends JpaRepository<QuitHabitEntity, UUID> {
    List<QuitHabitEntity> findByUserIdAndArchivedAtIsNullOrderByCreatedAtAsc(UUID userId);
    Optional<QuitHabitEntity> findByIdAndUserId(UUID id, UUID userId);
    long countByUserIdAndArchivedAtIsNull(UUID userId);
}
