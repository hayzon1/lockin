package com.lockin.service;

import com.lockin.dto.CalendarDayDto;
import com.lockin.dto.CalendarMonthResponse;
import com.lockin.dto.DailyChecklistResponse;
import com.lockin.entity.HabitEntity;
import com.lockin.entity.PeriodStatus;
import com.lockin.entity.TrackingPeriodEntity;
import com.lockin.exception.AppException;
import com.lockin.repository.HabitCompletionRepository;
import com.lockin.repository.HabitRepository;
import com.lockin.repository.TrackingPeriodRepository;
import com.lockin.security.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class CalendarService {

    private final TrackingPeriodRepository periodRepository;
    private final HabitRepository habitRepository;
    private final HabitCompletionRepository completionRepository;
    private final DailyTrackingService dailyTrackingService;
    private final HabitProgressService habitProgressService;

    public CalendarService(
            TrackingPeriodRepository periodRepository,
            HabitRepository habitRepository,
            HabitCompletionRepository completionRepository,
            DailyTrackingService dailyTrackingService,
            HabitProgressService habitProgressService
    ) {
        this.periodRepository = periodRepository;
        this.habitRepository = habitRepository;
        this.completionRepository = completionRepository;
        this.dailyTrackingService = dailyTrackingService;
        this.habitProgressService = habitProgressService;
    }

    @Transactional(readOnly = true)
    public CalendarMonthResponse getMonthView(UserPrincipal principal, UUID periodId, int year, int month) {
        if (month < 1 || month > 12) {
            throw new AppException("Invalid month: must be between 1 and 12", HttpStatus.BAD_REQUEST);
        }

        // Every period of the user, so days of earlier periods stay in the heatmap after a new one starts.
        List<TrackingPeriodEntity> allPeriods = periodRepository.findByUserIdOrderByStartDateDesc(principal.getId());

        // The run named in the header. Optional: with no active run the grid still shows past runs.
        TrackingPeriodEntity period;
        if (periodId != null) {
            period = periodRepository.findByIdAndUserId(periodId, principal.getId())
                    .orElseThrow(() -> new AppException("Habit run not found", HttpStatus.NOT_FOUND));
        } else {
            period = allPeriods.stream().filter(p -> p.getStatus() == PeriodStatus.ACTIVE).findFirst()
                    .orElse(allPeriods.isEmpty() ? null : allPeriods.get(0));
        }
        Map<UUID, List<HabitEntity>> habitsByPeriod = new HashMap<>();
        YearMonth ym = YearMonth.of(year, month);
        LocalDate today = LocalDate.now();

        List<CalendarDayDto> days = new ArrayList<>();
        int daysInMonth = ym.lengthOfMonth();

        for (int day = 1; day <= daysInMonth; day++) {
            LocalDate date = ym.atDay(day);
            boolean isFuture = date.isAfter(today);
            boolean isToday = date.isEqual(today);
            // The active period wins for a date. Past days not covered by it belong to the latest earlier period.
            TrackingPeriodEntity owner = allPeriods.stream()
                    .filter(p -> p.getStatus() == PeriodStatus.ACTIVE && covers(p, date))
                    .findFirst()
                    .orElseGet(() -> isFuture ? null : allPeriods.stream().filter(p -> covers(p, date)).findFirst().orElse(null));
            boolean inPeriod = owner != null;
            List<HabitEntity> habits = owner == null ? List.of() : habitsByPeriod.computeIfAbsent(owner.getId(),
                    id -> habitRepository.findByPeriodIdAndUserIdOrderByDisplayOrderAsc(id, principal.getId()));

            if (!inPeriod) {
                days.add(new CalendarDayDto(date, day, false, 0, 0, null, 0, isFuture, isToday));
            } else if (isFuture) {
                long scheduledCount = habits.stream()
                        .filter(h -> dailyTrackingService.isHabitEligibleOnDate(h, date))
                        .count();
                days.add(new CalendarDayDto(date, day, true, (int) scheduledCount, 0, null, 0, true, isToday));
            } else {
                List<HabitEntity> eligible = habits.stream()
                        .filter(h -> dailyTrackingService.isHabitEligibleOnDate(h, date))
                        .toList();

                Set<UUID> ids = eligible.stream().map(HabitEntity::getId).collect(Collectors.toSet());
                int completed = ids.isEmpty() ? 0 :
                        completionRepository.findByHabitIdInAndCompletionDate(ids, date).size();

                int eligibleCount = eligible.size();
                double credit = habitProgressService.dayCredit(eligible, date);
                Double percentage = eligibleCount == 0 ? null :
                        Math.round((credit / eligibleCount) * 1000.0) / 10.0;

                int intensity = 0;
                if (percentage != null && percentage > 0.0) {
                    if (percentage <= 25.0) {
                        intensity = 1;
                    } else if (percentage <= 50.0) {
                        intensity = 2;
                    } else if (percentage <= 75.0) {
                        intensity = 3;
                    } else {
                        intensity = 4;
                    }
                }

                days.add(new CalendarDayDto(date, day, true, eligibleCount, completed, percentage, intensity, false, isToday));
            }
        }

        return new CalendarMonthResponse(
                year,
                month,
                ym.getMonth().getDisplayName(TextStyle.FULL, Locale.ENGLISH),
                period != null ? period.getId() : null,
                period != null ? period.getName() : null,
                days
        );
    }

    private static boolean covers(TrackingPeriodEntity p, LocalDate date) {
        return !date.isBefore(p.getStartDate()) && !date.isAfter(p.getEndDate());
    }

    @Transactional(readOnly = true)
    public DailyChecklistResponse getDayDetails(UserPrincipal principal, UUID periodId, LocalDate date) {
        periodRepository.findByIdAndUserId(periodId, principal.getId())
                .orElseThrow(() -> new AppException("Habit run not found", HttpStatus.NOT_FOUND));

        return dailyTrackingService.getDailyChecklist(principal, date);
    }
}
