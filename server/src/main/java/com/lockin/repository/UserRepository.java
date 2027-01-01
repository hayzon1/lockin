package com.lockin.repository;

import com.lockin.entity.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<UserEntity, UUID> {
    Optional<UserEntity> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    long countByEmailVerifiedTrue();

    /** Marks the user as active now. Coming back also cancels a scheduled deletion. */
    @Modifying
    @Query(value = "UPDATE users SET last_active_at = now(), deletion_scheduled_at = NULL WHERE id = :id", nativeQuery = true)
    int touch(@Param("id") UUID id);

    @Modifying
    @Query(value = "UPDATE users SET deletion_scheduled_at = :at WHERE id = :id AND role <> 'ADMIN'", nativeQuery = true)
    int scheduleDeletion(@Param("id") UUID id, @Param("at") Instant at);

    @Modifying
    @Query(value = "UPDATE users SET deletion_scheduled_at = NULL WHERE id = :id", nativeQuery = true)
    int cancelDeletion(@Param("id") UUID id);

    @Query(value = "SELECT id FROM users WHERE deletion_scheduled_at IS NOT NULL AND deletion_scheduled_at <= now() AND role <> 'ADMIN'", nativeQuery = true)
    List<UUID> findDueForDeletion();
}
