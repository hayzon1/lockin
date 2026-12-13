package com.lockin.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.UUID;

public class ConnectorCheckinRequest {

    @NotNull(message = "habitId is required")
    private UUID habitId;

    /** Defaults to today when omitted. */
    private LocalDate date;

    /** Number of ticks to add (for multi-tick habits such as Salah). Defaults to 1. */
    @Min(value = 1, message = "count must be at least 1")
    @Max(value = 20, message = "count cannot exceed 20")
    private Integer count;

    public ConnectorCheckinRequest() {}

    public ConnectorCheckinRequest(UUID habitId, LocalDate date, Integer count) {
        this.habitId = habitId;
        this.date = date;
        this.count = count;
    }

    public UUID getHabitId() { return habitId; }
    public void setHabitId(UUID habitId) { this.habitId = habitId; }
    public LocalDate getDate() { return date; }
    public void setDate(LocalDate date) { this.date = date; }
    public Integer getCount() { return count; }
    public void setCount(Integer count) { this.count = count; }
}
