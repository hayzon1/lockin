package com.lockin.repository;

import com.lockin.entity.QuitSlipEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface QuitSlipRepository extends JpaRepository<QuitSlipEntity, UUID> {
    List<QuitSlipEntity> findByHabitIdInOrderBySlippedOnAscCreatedAtAsc(Collection<UUID> habitIds);
    Optional<QuitSlipEntity> findByIdAndUserId(UUID id, UUID userId);
}
