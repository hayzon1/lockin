package com.lockin.repository;

import com.lockin.entity.LoginLinkTokenEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface LoginLinkTokenRepository extends JpaRepository<LoginLinkTokenEntity, UUID> {
    Optional<LoginLinkTokenEntity> findByTokenHash(String tokenHash);
    void deleteByUserId(UUID userId);
}
