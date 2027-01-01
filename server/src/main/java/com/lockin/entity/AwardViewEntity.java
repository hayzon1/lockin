package com.lockin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** Marks that a user has seen one award (a tier in one habit run). */
@Entity
@Table(name = "award_views")
public class AwardViewEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "period_id", nullable = false)
    private UUID periodId;

    @Column(name = "tier", nullable = false)
    private int tier;

    @Column(name = "seen_at", nullable = false, updatable = false)
    private Instant seenAt = Instant.now();

    protected AwardViewEntity() {}

    public AwardViewEntity(UUID userId, UUID periodId, int tier) {
        this.userId = userId;
        this.periodId = periodId;
        this.tier = tier;
    }

    public UUID getPeriodId() {
        return periodId;
    }

    public int getTier() {
        return tier;
    }
}
