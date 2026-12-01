package com.lockin.repository;

import com.lockin.entity.ReminderSettingsEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ReminderSettingsRepository extends JpaRepository<ReminderSettingsEntity, UUID> {
    List<ReminderSettingsEntity> findByEnabledTrue();
}
