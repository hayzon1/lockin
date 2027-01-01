package com.lockin.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AwardDtos {

    private AwardDtos() {}

    /** One award earned: the tier (7, 14, 30, 60 or 90 full days) and the day it was reached. */
    public record AwardDto(int days, LocalDate earnedOn, boolean seen) {}

    /** A habit run with how many full (100%) days it has and the awards they earned. */
    public record RunAwardsDto(
            UUID periodId,
            String periodName,
            String status,
            LocalDate startDate,
            LocalDate endDate,
            int totalDays,
            int fullDays,
            List<AwardDto> awards
    ) {}

    public record MarkSeenRequest(UUID periodId, List<Integer> days) {}
}
