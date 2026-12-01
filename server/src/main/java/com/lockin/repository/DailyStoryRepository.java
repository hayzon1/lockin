package com.lockin.repository;

import com.lockin.entity.DailyStoryEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

public interface DailyStoryRepository extends JpaRepository<DailyStoryEntity, UUID> {
    Optional<DailyStoryEntity> findByUserIdAndStoryDate(UUID userId, LocalDate storyDate);
}
