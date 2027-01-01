package com.lockin.dto;

import java.time.LocalDate;
import java.util.UUID;

public final class AwardDtos {

    private AwardDtos() {}

    /**
     * One habit run and its trophy. The run's length picks the trophy (7, 14, 21, 30, 60 or 90 days).
     * It is earned once the run's last day is over with an overall completion of at least 50%.
     */
    public record RunAwardDto(
            UUID periodId,
            String periodName,
            String status,
            LocalDate startDate,
            LocalDate endDate,
            int totalDays,
            Integer tier,       // trophy for this length; null for runs shorter than 7 days
            Double score,       // overall completion so far, same number as Analytics
            boolean over,       // the run's last day has passed
            boolean earned,     // over, has a tier, and score >= 50
            int daysLeft,       // days until the run is over (0 once over)
            boolean seen        // the award show has been played for it
    ) {}

    public record MarkSeenRequest(UUID periodId) {}
}
