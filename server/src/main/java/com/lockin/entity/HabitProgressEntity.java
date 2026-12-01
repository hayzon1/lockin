package com.lockin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** One tick of a habit that needs several ticks in a day. */
@Entity
@Table(name = "habit_progress")
public class HabitProgressEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "habit_id", nullable = false)
    private HabitEntity habit;

    @Column(name = "progress_date", nullable = false)
    private LocalDate progressDate;

    @Column(nullable = false)
    private int slot;

    @Column(name = "completed_at", nullable = false)
    private Instant completedAt = Instant.now();

    public HabitProgressEntity() {}

    public HabitProgressEntity(UserEntity user, HabitEntity habit, LocalDate progressDate, int slot) {
        this.user = user;
        this.habit = habit;
        this.progressDate = progressDate;
        this.slot = slot;
    }

    public UUID getId() { return id; }
    public UserEntity getUser() { return user; }
    public HabitEntity getHabit() { return habit; }
    public LocalDate getProgressDate() { return progressDate; }
    public int getSlot() { return slot; }
    public Instant getCompletedAt() { return completedAt; }
}
