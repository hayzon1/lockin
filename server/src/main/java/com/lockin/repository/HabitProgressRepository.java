package com.lockin.repository;

import com.lockin.entity.HabitProgressEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface HabitProgressRepository extends JpaRepository<HabitProgressEntity, UUID> {
    List<HabitProgressEntity> findByHabitIdAndProgressDateOrderBySlotAsc(UUID habitId, LocalDate progressDate);
    List<HabitProgressEntity> findByHabitIdInAndProgressDate(Collection<UUID> habitIds, LocalDate progressDate);
    List<HabitProgressEntity> findByHabitId(UUID habitId);
    void deleteByHabitIdAndProgressDateAndSlot(UUID habitId, LocalDate progressDate, int slot);
}
