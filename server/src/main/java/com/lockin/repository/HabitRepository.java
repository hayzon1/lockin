package com.lockin.repository;

import com.lockin.entity.HabitEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface HabitRepository extends JpaRepository<HabitEntity, UUID> {

    List<HabitEntity> findByPeriodIdAndUserIdOrderByDisplayOrderAsc(UUID periodId, UUID userId);

    List<HabitEntity> findByUserId(UUID userId);

    /** Habits with reminders on, in the user's active run. */
    @org.springframework.data.jpa.repository.Query("select h from HabitEntity h where h.user.id = :userId and h.reminderMode <> 'OFF' "
            + "and h.archivedAt is null and h.period.status = com.lockin.entity.PeriodStatus.ACTIVE")
    List<HabitEntity> findWithRemindersOn(@org.springframework.data.repository.query.Param("userId") UUID userId);

    List<HabitEntity> findByGoalIdAndUserId(UUID goalId, UUID userId);

    Optional<HabitEntity> findByIdAndUserId(UUID id, UUID userId);
}
