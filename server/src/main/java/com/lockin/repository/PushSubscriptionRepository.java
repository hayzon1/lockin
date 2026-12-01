package com.lockin.repository;

import com.lockin.entity.PushSubscriptionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscriptionEntity, UUID> {
    List<PushSubscriptionEntity> findByUserId(UUID userId);
    Optional<PushSubscriptionEntity> findByEndpoint(String endpoint);
    long countByUserId(UUID userId);
    void deleteByEndpointAndUserId(String endpoint, UUID userId);
}
