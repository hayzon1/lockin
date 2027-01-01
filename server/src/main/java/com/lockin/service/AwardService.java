package com.lockin.service;

import com.lockin.dto.AwardDtos.AwardDto;
import com.lockin.dto.AwardDtos.RunAwardsDto;
import com.lockin.dto.GrowthPointDto;
import com.lockin.entity.AwardViewEntity;
import com.lockin.entity.TrackingPeriodEntity;
import com.lockin.exception.AppException;
import com.lockin.repository.AwardViewRepository;
import com.lockin.repository.TrackingPeriodRepository;
import com.lockin.security.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/**
 * LOCKIN Awards. A run earns a tier each time its count of full (100%) days reaches
 * 7, 14, 30, 60 or 90. Nothing is stored about earning them: they come straight from
 * the check-ins, so they are always right and show on every device. Only "seen" is stored.
 */
@Service
public class AwardService {

    public static final List<Integer> TIERS = List.of(7, 14, 30, 60, 90);

    private final TrackingPeriodRepository periodRepository;
    private final AnalyticsService analyticsService;
    private final AwardViewRepository viewRepository;

    public AwardService(TrackingPeriodRepository periodRepository, AnalyticsService analyticsService,
                        AwardViewRepository viewRepository) {
        this.periodRepository = periodRepository;
        this.analyticsService = analyticsService;
        this.viewRepository = viewRepository;
    }

    @Transactional(readOnly = true)
    public List<RunAwardsDto> list(UserPrincipal principal) {
        UUID userId = principal.getId();
        Set<String> seen = viewRepository.findByUserId(userId).stream()
                .map(v -> v.getPeriodId() + ":" + v.getTier())
                .collect(Collectors.toSet());

        List<RunAwardsDto> runs = new ArrayList<>();
        for (TrackingPeriodEntity period : periodRepository.findByUserIdOrderByStartDateDesc(userId)) {
            // Same rule as the dashboard: a past or current day with habits due, all of them done.
            List<LocalDate> fullDates = analyticsService.getGrowthTrajectory(principal, period.getId()).stream()
                    .filter(g -> !g.isFuture() && g.getEligibleCount() > 0
                            && g.getCompletionPercentage() != null && g.getCompletionPercentage() >= 100.0)
                    .map(GrowthPointDto::getDate)
                    .sorted()
                    .toList();

            List<AwardDto> awards = new ArrayList<>();
            for (int tier : TIERS) {
                if (fullDates.size() >= tier) {
                    awards.add(new AwardDto(tier, fullDates.get(tier - 1), seen.contains(period.getId() + ":" + tier)));
                }
            }
            int totalDays = (int) ChronoUnit.DAYS.between(period.getStartDate(), period.getEndDate()) + 1;
            runs.add(new RunAwardsDto(period.getId(), period.getName(), period.getStatus().name(),
                    period.getStartDate(), period.getEndDate(), totalDays, fullDates.size(), awards));
        }
        return runs;
    }

    @Transactional
    public void markSeen(UserPrincipal principal, UUID periodId, List<Integer> days) {
        if (periodId == null || days == null || days.isEmpty()) {
            throw new AppException("Say which awards were seen.", HttpStatus.BAD_REQUEST);
        }
        periodRepository.findByIdAndUserId(periodId, principal.getId())
                .orElseThrow(() -> new AppException("Habit run not found", HttpStatus.NOT_FOUND));
        for (Integer tier : new LinkedHashSet<>(days)) {
            if (tier != null && TIERS.contains(tier)
                    && !viewRepository.existsByUserIdAndPeriodIdAndTier(principal.getId(), periodId, tier)) {
                viewRepository.save(new AwardViewEntity(principal.getId(), periodId, tier));
            }
        }
    }
}
