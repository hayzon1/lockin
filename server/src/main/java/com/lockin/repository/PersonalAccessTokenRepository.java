package com.lockin.repository;

import com.lockin.entity.PersonalAccessTokenEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PersonalAccessTokenRepository extends JpaRepository<PersonalAccessTokenEntity, UUID> {
    Optional<PersonalAccessTokenEntity> findByTokenHash(String tokenHash);
    List<PersonalAccessTokenEntity> findByUserIdOrderByCreatedAtDesc(UUID userId);
    Optional<PersonalAccessTokenEntity> findByIdAndUserId(UUID id, UUID userId);
    void deleteByUserId(UUID userId);
}
