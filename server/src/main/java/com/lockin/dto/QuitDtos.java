package com.lockin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Requests and responses for the PIN-locked quit habits space. */
public final class QuitDtos {

    private QuitDtos() {}

    // pinLength lets the app check the PIN as soon as the last digit is typed (null if not known yet).
    public record StatusResponse(boolean hasPin, Instant lockedUntil, Integer pinLength) {}

    public record UnlockResponse(String token, Instant expiresAt) {}

    public record PinRequest(@NotBlank String pin) {}

    public record ResetPinRequest(@NotBlank String password, @NotBlank String newPin) {}

    public record CreateHabitRequest(
            @NotBlank @Size(max = 120) String name,
            @Size(max = 500) String why,
            LocalDate startedOn
    ) {}

    public record SlipRequest(LocalDate date, @Size(max = 280) String note, LocalDate today) {}

    public record SlipDto(UUID id, LocalDate date, String note) {}

    public record HabitDto(
            UUID id,
            String name,
            String why,
            LocalDate startedOn,
            LocalDate cleanSince,
            long daysClean,
            long longestRun,
            int totalSlips,
            boolean slippedToday,
            Integer nextMilestone,
            List<SlipDto> recentSlips
    ) {}
}
