package com.lockin.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.time.Instant;
import java.util.UUID;

/** The PIN that locks a user's quit habits. One row per user. */
@Entity
@Table(name = "quit_vaults")
public class QuitVaultEntity {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "pin_hash", nullable = false, length = 100)
    private String pinHash;

    @Column(name = "pin_changed_at", nullable = false)
    private Instant pinChangedAt;

    @Column(name = "failed_attempts", nullable = false)
    private int failedAttempts = 0;

    @Column(name = "locked_until")
    private Instant lockedUntil;

    // Number of digits in the PIN; null for PINs set before this was stored.
    @JdbcTypeCode(SqlTypes.SMALLINT)
    @Column(name = "pin_length")
    private Integer pinLength;

    public QuitVaultEntity() {}

    public QuitVaultEntity(UUID userId, String pinHash) {
        this.userId = userId;
        this.pinHash = pinHash;
        this.pinChangedAt = Instant.now();
    }

    public UUID getUserId() { return userId; }
    public String getPinHash() { return pinHash; }
    public void setPinHash(String pinHash) { this.pinHash = pinHash; }
    public Instant getPinChangedAt() { return pinChangedAt; }
    public void setPinChangedAt(Instant pinChangedAt) { this.pinChangedAt = pinChangedAt; }
    public int getFailedAttempts() { return failedAttempts; }
    public void setFailedAttempts(int failedAttempts) { this.failedAttempts = failedAttempts; }
    public Instant getLockedUntil() { return lockedUntil; }
    public void setLockedUntil(Instant lockedUntil) { this.lockedUntil = lockedUntil; }
    public Integer getPinLength() { return pinLength; }
    public void setPinLength(Integer pinLength) { this.pinLength = pinLength; }
}
