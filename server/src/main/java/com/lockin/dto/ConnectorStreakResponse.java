package com.lockin.dto;

import java.util.UUID;

public class ConnectorStreakResponse {
    private UUID periodId;
    private String periodName;
    private int currentStreak;
    private int longestStreak;
    private Double overallCompletionPercentage;

    public ConnectorStreakResponse() {}

    public ConnectorStreakResponse(UUID periodId, String periodName, int currentStreak,
                                   int longestStreak, Double overallCompletionPercentage) {
        this.periodId = periodId;
        this.periodName = periodName;
        this.currentStreak = currentStreak;
        this.longestStreak = longestStreak;
        this.overallCompletionPercentage = overallCompletionPercentage;
    }

    public UUID getPeriodId() { return periodId; }
    public String getPeriodName() { return periodName; }
    public int getCurrentStreak() { return currentStreak; }
    public int getLongestStreak() { return longestStreak; }
    public Double getOverallCompletionPercentage() { return overallCompletionPercentage; }
}
