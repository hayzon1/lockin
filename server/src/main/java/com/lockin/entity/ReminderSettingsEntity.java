package com.lockin.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "reminder_settings")
public class ReminderSettingsEntity {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(nullable = false)
    private boolean enabled = false;

    @Column(name = "reminder_time", nullable = false, length = 5)
    private String reminderTime = "20:00";

    @Column(name = "time_zone", nullable = false, length = 64)
    private String timeZone = "UTC";

    @Column(name = "last_sent_date")
    private LocalDate lastSentDate;

    @Column(name = "habit_enabled", nullable = false)
    private boolean habitEnabled = true;

    @Column(name = "story_enabled", nullable = false)
    private boolean storyEnabled = true;

    @Column(name = "story_time", nullable = false, length = 5)
    private String storyTime = "21:00";

    @Column(name = "story_last_sent")
    private LocalDate storyLastSent;

    @Column(name = "lesson_enabled", nullable = false)
    private boolean lessonEnabled = true;

    @Column(name = "lesson_time", nullable = false, length = 5)
    private String lessonTime = "08:00";

    @Column(name = "lesson_last_sent")
    private LocalDate lessonLastSent;

    @Column(name = "prayer_enabled", nullable = false)
    private boolean prayerEnabled = false;

    @Column(name = "prayer_city", length = 80)
    private String prayerCity;

    @Column(name = "prayer_country", length = 80)
    private String prayerCountry;

    @Column(name = "prayer_sent_date")
    private LocalDate prayerSentDate;

    /** Comma separated prayer names already sent on prayerSentDate. */
    @Column(name = "prayer_sent", length = 80)
    private String prayerSent;

    @Column(name = "task_enabled", nullable = false)
    private boolean taskEnabled = true;

    @Column(name = "task_digest_time", nullable = false, length = 5)
    private String taskDigestTime = "08:30";

    @Column(name = "task_digest_last_sent")
    private LocalDate taskDigestLastSent;

    // Waking hours: automatic habit reminders are spread between these.
    @Column(name = "wake_time", nullable = false, length = 5)
    private String wakeTime = "08:00";

    @Column(name = "sleep_time", nullable = false, length = 5)
    private String sleepTime = "22:00";

    public String getWakeTime() { return wakeTime; }
    public void setWakeTime(String wakeTime) { this.wakeTime = wakeTime; }
    public String getSleepTime() { return sleepTime; }
    public void setSleepTime(String sleepTime) { this.sleepTime = sleepTime; }

    public ReminderSettingsEntity() {}

    public ReminderSettingsEntity(UUID userId) { this.userId = userId; }

    public UUID getUserId() { return userId; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public String getReminderTime() { return reminderTime; }
    public void setReminderTime(String reminderTime) { this.reminderTime = reminderTime; }
    public String getTimeZone() { return timeZone; }
    public void setTimeZone(String timeZone) { this.timeZone = timeZone; }
    public boolean isHabitEnabled() { return habitEnabled; }
    public void setHabitEnabled(boolean v) { this.habitEnabled = v; }
    public boolean isStoryEnabled() { return storyEnabled; }
    public void setStoryEnabled(boolean v) { this.storyEnabled = v; }
    public String getStoryTime() { return storyTime; }
    public void setStoryTime(String v) { this.storyTime = v; }
    public LocalDate getStoryLastSent() { return storyLastSent; }
    public void setStoryLastSent(LocalDate v) { this.storyLastSent = v; }
    public boolean isLessonEnabled() { return lessonEnabled; }
    public void setLessonEnabled(boolean v) { this.lessonEnabled = v; }
    public String getLessonTime() { return lessonTime; }
    public void setLessonTime(String v) { this.lessonTime = v; }
    public LocalDate getLessonLastSent() { return lessonLastSent; }
    public void setLessonLastSent(LocalDate v) { this.lessonLastSent = v; }
    public boolean isPrayerEnabled() { return prayerEnabled; }
    public void setPrayerEnabled(boolean v) { this.prayerEnabled = v; }
    public String getPrayerCity() { return prayerCity; }
    public void setPrayerCity(String v) { this.prayerCity = v; }
    public String getPrayerCountry() { return prayerCountry; }
    public void setPrayerCountry(String v) { this.prayerCountry = v; }
    public LocalDate getPrayerSentDate() { return prayerSentDate; }
    public void setPrayerSentDate(LocalDate v) { this.prayerSentDate = v; }
    public String getPrayerSent() { return prayerSent; }
    public void setPrayerSent(String v) { this.prayerSent = v; }
    public boolean isTaskEnabled() { return taskEnabled; }
    public void setTaskEnabled(boolean v) { this.taskEnabled = v; }
    public String getTaskDigestTime() { return taskDigestTime; }
    public void setTaskDigestTime(String v) { this.taskDigestTime = v; }
    public LocalDate getTaskDigestLastSent() { return taskDigestLastSent; }
    public void setTaskDigestLastSent(LocalDate v) { this.taskDigestLastSent = v; }
    public LocalDate getLastSentDate() { return lastSentDate; }
    public void setLastSentDate(LocalDate lastSentDate) { this.lastSentDate = lastSentDate; }
}
