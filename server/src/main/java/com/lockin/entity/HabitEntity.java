package com.lockin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "habits")
public class HabitEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "period_id", nullable = false)
    private TrackingPeriodEntity period;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "goal_id")
    private LongTermGoalEntity goal;

    @Column(nullable = false, length = 128)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 64)
    private String category;

    @Column(name = "two_minute_version", length = 255)
    private String twoMinuteVersion;

    @Column(name = "habit_stack_cue", length = 255)
    private String habitStackCue;

    @Column(name = "display_order", nullable = false)
    private int displayOrder = 0;

    @Column(name = "target_count", nullable = false)
    private int targetCount = 1;

    /** Names of the daily checkpoints, one per line (for example the five prayers). Empty when not used. */
    @Column(columnDefinition = "TEXT")
    private String checkpoints;

    @Column(name = "effective_start_date", nullable = false)
    private LocalDate effectiveStartDate;

    @Column(name = "archived_at")
    private Instant archivedAt;

    /** OFF, AUTO (spread across the waking day) or CUSTOM (reminderTimes). */
    @Column(name = "reminder_mode", nullable = false, length = 10)
    private String reminderMode = "OFF";

    /** The user's own reminder times, "07:00,13:00". Used when reminderMode is CUSTOM. */
    @Column(name = "reminder_times", length = 200)
    private String reminderTimes;

    @Column(name = "reminder_sent_date")
    private LocalDate reminderSentDate;

    /** Reminder numbers already handled on reminderSentDate, "0,1". */
    @Column(name = "reminder_sent", length = 100)
    private String reminderSent;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public HabitEntity() {}

    public String getReminderMode() { return reminderMode; }
    public void setReminderMode(String reminderMode) { this.reminderMode = reminderMode; }
    public String getReminderTimes() { return reminderTimes; }
    public void setReminderTimes(String reminderTimes) { this.reminderTimes = reminderTimes; }
    public LocalDate getReminderSentDate() { return reminderSentDate; }
    public void setReminderSentDate(LocalDate reminderSentDate) { this.reminderSentDate = reminderSentDate; }
    public String getReminderSent() { return reminderSent; }
    public void setReminderSent(String reminderSent) { this.reminderSent = reminderSent; }

    public HabitEntity(UserEntity user, TrackingPeriodEntity period, String name, LocalDate effectiveStartDate, int displayOrder) {
        this.user = user;
        this.period = period;
        this.name = name;
        this.effectiveStartDate = effectiveStartDate;
        this.displayOrder = displayOrder;
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = Instant.now();
        this.updatedAt = Instant.now();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public int getTargetCount() {
        return Math.max(1, targetCount);
    }

    public void setTargetCount(int targetCount) {
        this.targetCount = Math.max(1, targetCount);
    }

    public java.util.List<String> getCheckpointList() {
        if (checkpoints == null || checkpoints.isBlank()) return java.util.List.of();
        return java.util.Arrays.stream(checkpoints.split("\\n")).map(String::trim).filter(x -> !x.isEmpty()).toList();
    }

    public void setCheckpointList(java.util.List<String> names) {
        this.checkpoints = names == null || names.isEmpty() ? null : String.join("\n", names);
    }

    public boolean isArchived() {
        return archivedAt != null;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UserEntity getUser() {
        return user;
    }

    public void setUser(UserEntity user) {
        this.user = user;
    }

    public TrackingPeriodEntity getPeriod() {
        return period;
    }

    public void setPeriod(TrackingPeriodEntity period) {
        this.period = period;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public int getDisplayOrder() {
        return displayOrder;
    }

    public void setDisplayOrder(int displayOrder) {
        this.displayOrder = displayOrder;
    }

    public LocalDate getEffectiveStartDate() {
        return effectiveStartDate;
    }

    public void setEffectiveStartDate(LocalDate effectiveStartDate) {
        this.effectiveStartDate = effectiveStartDate;
    }

    public Instant getArchivedAt() {
        return archivedAt;
    }

    public void setArchivedAt(Instant archivedAt) {
        this.archivedAt = archivedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public LongTermGoalEntity getGoal() {
        return goal;
    }

    public void setGoal(LongTermGoalEntity goal) {
        this.goal = goal;
    }

    public String getTwoMinuteVersion() {
        return twoMinuteVersion;
    }

    public void setTwoMinuteVersion(String twoMinuteVersion) {
        this.twoMinuteVersion = twoMinuteVersion;
    }

    public String getHabitStackCue() {
        return habitStackCue;
    }

    public void setHabitStackCue(String habitStackCue) {
        this.habitStackCue = habitStackCue;
    }
}
