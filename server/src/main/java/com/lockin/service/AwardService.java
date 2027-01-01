package com.lockin.service;

import com.lockin.dto.AwardDtos.RunAwardDto;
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
 * LOCKIN Awards: one trophy per habit run.
 * The run's length picks the trophy: the longest of 7, 14, 21, 30, 60 and 90 days that fits.
 * It is earned when the run's last day is over and its overall completion (the same number
 * Analytics shows) is at least 50%. Nothing about earning is stored; only "seen" is.
 */
@Service
public class AwardService {

    public static final List<Integer> TIERS = List.of(7, 14, 21, 30, 60, 90);
    public static final double PASS_MARK = 50.0;

    private final TrackingPeriodRepository periodRepository;
    private final AnalyticsService analyticsService;
    private final AwardViewRepository viewRepository;

    public AwardService(TrackingPeriodRepository periodRepository, AnalyticsService analyticsService,
                        AwardViewRepository viewRepository) {
        this.periodRepository = periodRepository;
        this.analyticsService = analyticsService;
        this.viewRepository = viewRepository;
    }

    /** The trophy for a run of this many days, or null if it is shorter than 7. */
    public static Integer tierFor(int totalDays) {
        Integer tier = null;
        for (int t : TIERS) if (totalDays >= t) tier = t;
        return tier;
    }

    @Transactional(readOnly = true)
    public List<RunAwardDto> list(UserPrincipal principal) {
        UUID userId = principal.getId();
        // Keyed by run and trophy, so a run whose length changed gets its new trophy's show.
        Set<String> seen = viewRepository.findByUserId(userId).stream()
                .map(v -> v.getPeriodId() + ":" + v.getTier())
                .collect(Collectors.toSet());
        LocalDate today = LocalDate.now();

        List<RunAwardDto> runs = new ArrayList<>();
        for (TrackingPeriodEntity period : periodRepository.findByUserIdOrderByStartDateDesc(userId)) {
            int totalDays = (int) ChronoUnit.DAYS.between(period.getStartDate(), period.getEndDate()) + 1;
            Integer tier = tierFor(totalDays);
            boolean over = period.getEndDate().isBefore(today);
            Double score = period.getStartDate().isAfter(today) ? null
                    : analyticsService.getPeriodOverview(principal, period.getId()).getOverallCompletionPercentage();
            boolean earned = over && tier != null && score != null && score >= PASS_MARK;
            int daysLeft = over ? 0 : (int) ChronoUnit.DAYS.between(today, period.getEndDate()) + 1;
            runs.add(new RunAwardDto(period.getId(), period.getName(), period.getStatus().name(),
                    period.getStartDate(), period.getEndDate(), totalDays, tier, score, over, earned,
                    daysLeft, tier != null && seen.contains(period.getId() + ":" + tier)));
        }
        return runs;
    }

    @Transactional
    public void markSeen(UserPrincipal principal, UUID periodId) {
        if (periodId == null) {
            throw new AppException("Say which run's award was seen.", HttpStatus.BAD_REQUEST);
        }
        TrackingPeriodEntity period = periodRepository.findByIdAndUserId(periodId, principal.getId())
                .orElseThrow(() -> new AppException("Habit run not found", HttpStatus.NOT_FOUND));
        int totalDays = (int) ChronoUnit.DAYS.between(period.getStartDate(), period.getEndDate()) + 1;
        Integer tier = tierFor(totalDays);
        if (tier != null && !viewRepository.existsByUserIdAndPeriodIdAndTier(principal.getId(), periodId, tier)) {
            viewRepository.save(new AwardViewEntity(principal.getId(), periodId, tier));
        }
    }
}
