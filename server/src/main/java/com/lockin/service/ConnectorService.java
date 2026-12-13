package com.lockin.service;

import com.lockin.dto.ConnectorCheckinRequest;
import com.lockin.dto.ConnectorStreakResponse;
import com.lockin.dto.DailyChecklistItemDto;
import com.lockin.dto.DailyChecklistResponse;
import com.lockin.dto.PeriodOverviewAnalyticsDto;
import com.lockin.entity.PeriodStatus;
import com.lockin.entity.TrackingPeriodEntity;
import com.lockin.exception.AppException;
import com.lockin.repository.TrackingPeriodRepository;
import com.lockin.security.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

/** Thin connector facade over the existing tracking/analytics services. */
@Service
public class ConnectorService {

    private final DailyTrackingService dailyTrackingService;
    private final AnalyticsService analyticsService;
    private final TrackingPeriodRepository periodRepository;

    public ConnectorService(DailyTrackingService dailyTrackingService,
                            AnalyticsService analyticsService,
                            TrackingPeriodRepository periodRepository) {
        this.dailyTrackingService = dailyTrackingService;
        this.analyticsService = analyticsService;
        this.periodRepository = periodRepository;
    }

    @Transactional(readOnly = true)
    public DailyChecklistResponse today(UserPrincipal principal) {
        return dailyTrackingService.getDailyChecklist(principal, LocalDate.now());
    }

    @Transactional(readOnly = true)
    public ConnectorStreakResponse streak(UserPrincipal principal) {
        TrackingPeriodEntity period = periodRepository
                .findByUserIdAndStatus(principal.getId(), PeriodStatus.ACTIVE)
                .orElse(null);
        if (period == null) {
            return new ConnectorStreakResponse(null, null, 0, 0, null);
        }
        PeriodOverviewAnalyticsDto overview = analyticsService.getPeriodOverview(principal, period.getId());
        return new ConnectorStreakResponse(period.getId(), period.getName(),
                overview.getCurrentStreak(), overview.getLongestStreak(),
                overview.getOverallCompletionPercentage());
    }

    /**
     * Adds up to {@code count} ticks to a habit for a date (default today).
     * Extra ticks beyond the habit's remaining target are ignored, so calling
     * checkin twice is idempotent once the habit is complete.
     */
    @Transactional
    public DailyChecklistResponse checkin(UserPrincipal principal, ConnectorCheckinRequest request) {
        LocalDate date = request.getDate() != null ? request.getDate() : LocalDate.now();
        int count = request.getCount() != null ? request.getCount() : 1;

        DailyChecklistResponse checklist = dailyTrackingService.getDailyChecklist(principal, date);
        DailyChecklistItemDto item = checklist.getHabits().stream()
                .filter(h -> h.getHabitId().equals(request.getHabitId()))
                .findFirst()
                .orElseThrow(() -> new AppException(
                        "Habit not found for this date", HttpStatus.NOT_FOUND));

        int remaining = item.getTargetCount() > 1
                ? item.getTargetCount() - item.getDoneSlots().size()
                : (item.isCompleted() ? 0 : 1);
        int ticks = Math.min(count, Math.max(remaining, 0));

        DailyChecklistResponse result = checklist;
        for (int i = 0; i < ticks; i++) {
            result = dailyTrackingService.checkHabit(principal, request.getHabitId(), date, null);
        }
        return result;
    }
}
