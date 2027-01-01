package com.lockin.dto;

import java.util.List;

public final class HabitReminderDtos {

    private HabitReminderDtos() {}

    /** mode: OFF, AUTO or CUSTOM. times: the user's own times, only for CUSTOM ("07:00"). */
    public record HabitReminderRequest(String mode, List<String> times) {}

    /** customTimes: the saved own times. schedule: when reminders actually go off each day. */
    public record HabitReminderDto(String mode, List<String> customTimes, List<String> schedule) {}
}
