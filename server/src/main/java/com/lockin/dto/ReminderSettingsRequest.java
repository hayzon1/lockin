package com.lockin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** The first three fields are required. Every other field is optional: null means leave it as it is. */
public record ReminderSettingsRequest(
        boolean enabled,
        @NotBlank @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Time must look like 20:00") String time,
        @NotBlank String timeZone,
        Boolean habitEnabled,
        Boolean storyEnabled,
        @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Time must look like 21:00") String storyTime,
        Boolean lessonEnabled,
        @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Time must look like 08:00") String lessonTime,
        Boolean prayerEnabled,
        @Size(max = 80) String prayerCity,
        @Size(max = 80) String prayerCountry,
        Boolean taskEnabled,
        @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Time must look like 08:30") String taskDigestTime,
        @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Time must look like 08:00") String wakeTime,
        @Pattern(regexp = "^([01]\\d|2[0-3]):[0-5]\\d$", message = "Time must look like 22:00") String sleepTime
) {}
