package com.lockin.dto;

public record ReminderSettingsDto(
        boolean enabled,
        String time,
        String timeZone,
        boolean hasDevice,
        boolean habitEnabled,
        boolean storyEnabled,
        String storyTime,
        boolean lessonEnabled,
        String lessonTime,
        boolean prayerEnabled,
        String prayerCity,
        String prayerCountry,
        boolean taskEnabled,
        String taskDigestTime,
        String wakeTime,
        String sleepTime
) {}
