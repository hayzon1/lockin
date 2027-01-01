package com.lockin.repository;

import com.lockin.entity.AwardViewEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AwardViewRepository extends JpaRepository<AwardViewEntity, UUID> {
    List<AwardViewEntity> findByUserId(UUID userId);
    boolean existsByUserIdAndPeriodIdAndTier(UUID userId, UUID periodId, int tier);
}
