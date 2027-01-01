package com.lockin.repository;

import com.lockin.entity.QuitVaultEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface QuitVaultRepository extends JpaRepository<QuitVaultEntity, UUID> {
}
