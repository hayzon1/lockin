package com.lockin.service;

import com.lockin.dto.DailyChecklistItemDto;
import com.lockin.dto.DailyChecklistResponse;
import com.lockin.entity.*;
import com.lockin.exception.AppException;
import com.lockin.repository.HabitCompletionRepository;
import com.lockin.repository.HabitProgressRepository;
import com.lockin.repository.HabitRepository;
import com.lockin.repository.TrackingPeriodRepository;
import com.lockin.repository.UserRepository;
import com.lockin.security.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.TextStyle;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class DailyTrackingService {

    private final HabitRepository habitRepository;
    private final HabitCompletionRepository completionRepository;
    private final HabitProgressRepository progressRepository;
    private final HabitProgressService habitProgressService;
    private final TrackingPeriodRepository periodRepository;
    private final UserRepository userRepository;

    public DailyTrackingService(
            HabitRepository habitRepository,
            HabitCompletionRepository completionRepository,
            HabitProgressRepository progressRepository,
            HabitProgressService habitProgressService,
            TrackingPeriodRepository periodRepository,
            UserRepository userRepository
    ) {
        this.habitRepository = habitRepository;
        this.completionRepository = completionRepository;
        this.progressRepository = progressRepository;
        this.habitProgressService = habitProgressService;
        this.periodRepository = periodRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public DailyChecklistResponse getDailyChecklist(UserPrincipal principal, LocalDate date) {
        LocalDate targetDate = date != null ? date : LocalDate.now();
        UUID userId = principal.getId();

        // Find active period first, then fallback to any period covering the date
        TrackingPeriodEntity period = periodRepository.findByUserIdAndStatus(userId, PeriodStatus.ACTIVE)
                .filter(p -> !targetDate.isBefore(p.getStartDate()) && !targetDate.isAfter(p.getEndDate()))
                .orElseGet(() -> periodRepository.findByUserIdOrderByStartDateDesc(userId).stream()
                        .filter(p -> !targetDate.isBefore(p.getStartDate()) && !targetDate.isAfter(p.getEndDate()))
                        .findFirst()
                        .orElse(null)
                );

        if (period == null) {
            return new DailyChecklistResponse(
                    targetDate,
                    targetDate.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.ENGLISH),
                    null,
                    null,
                    List.of(),
                    0,
                    0,
                    null
            );
        }

        List<HabitEntity> allHabits = habitRepository.findByPeriodIdAndUserIdOrderByDisplayOrderAsc(period.getId(), userId);

        // Filter habits eligible on targetDate
        List<HabitEntity> eligibleHabits = allHabits.stream()
                .filter(h -> isHabitEligibleOnDate(h, targetDate))
                .toList();

        Set<UUID> eligibleHabitIds = eligibleHabits.stream()
                .map(HabitEntity::getId)
                .collect(Collectors.toSet());

        List<HabitCompletionEntity> completions = eligibleHabitIds.isEmpty()
                ? List.of()
                : completionRepository.findByHabitIdInAndCompletionDate(eligibleHabitIds, targetDate);

        Map<UUID, Instant> completionMap = completions.stream()
                .collect(Collectors.toMap(c -> c.getHabit().getId(), HabitCompletionEntity::getCompletedAt));

        Map<UUID, List<Integer>> slotsByHabit = habitProgressService.slotsFor(eligibleHabits, targetDate);

        List<DailyChecklistItemDto> items = eligibleHabits.stream()
                .map(h -> {
                    DailyChecklistItemDto item = new DailyChecklistItemDto(
                        h.getId(),
                        h.getName(),
                        h.getDescription(),
                        h.getCategory(),
                        h.getDisplayOrder(),
                        completionMap.containsKey(h.getId()),
                        completionMap.get(h.getId()),
                        h.getGoal() != null ? h.getGoal().getId() : null,
                        h.getGoal() != null ? h.getGoal().getTitle() : null,
                        h.getTwoMinuteVersion(),
                        h.getHabitStackCue()
                    );
                    item.setTargetCount(h.getTargetCount());
                    item.setCheckpoints(new ArrayList<>(h.getCheckpointList()));
                    item.setDoneSlots(new ArrayList<>(slotsByHabit.getOrDefault(h.getId(), List.of())));
                    item.setReminderMode(h.getReminderMode());
                    item.setReminderTimes(new ArrayList<>(HabitReminderSchedule.format(HabitReminderSchedule.parse(h.getReminderTimes()))));
                    return item;
                })
                .toList();

        int eligibleCount = eligibleHabits.size();
        int completedCount = completions.size();
        // Partial progress counts toward the day's percentage; "done" counts stay full completions only.
        double credit = habitProgressService.dayCredit(eligibleHabits, targetDate);
        Double percentage = eligibleCount == 0 ? null : Math.round((credit / eligibleCount) * 1000.0) / 10.0;

        return new DailyChecklistResponse(
                targetDate,
                targetDate.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.ENGLISH),
                period.getId(),
                period.getName(),
                items,
                eligibleCount,
                completedCount,
                percentage
        );
    }

    @Transactional
    public DailyChecklistResponse checkHabit(UserPrincipal principal, UUID habitId, LocalDate date) {
        return checkHabit(principal, habitId, date, null);
    }

    @Transactional
    public DailyChecklistResponse checkHabit(UserPrincipal principal, UUID habitId, LocalDate date, Integer slot) {
        HabitEntity habit = habitRepository.findByIdAndUserId(habitId, principal.getId())
                .orElseThrow(() -> new AppException("Habit not found", HttpStatus.NOT_FOUND));

        TrackingPeriodEntity period = habit.getPeriod();
        if (period.getStatus() == PeriodStatus.COMPLETED) {
            throw new AppException("\"" + period.getName() + "\" is finished, so its days are locked and can't be ticked or unticked.", HttpStatus.CONFLICT);
        }

        if (date.isBefore(period.getStartDate()) || date.isAfter(period.getEndDate())) {
            throw new AppException("Date is outside the habit run bounds", HttpStatus.BAD_REQUEST);
        }

        if (!isHabitEligibleOnDate(habit, date)) {
            throw new AppException("Habit was not active on this date", HttpStatus.BAD_REQUEST);
        }

        UserEntity user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new AppException("User not found", HttpStatus.NOT_FOUND));
        int target = habit.getTargetCount();

        if (target > 1) {
            List<Integer> ticked = progressRepository.findByHabitIdAndProgressDateOrderBySlotAsc(habitId, date).stream()
                    .map(HabitProgressEntity::getSlot).toList();
            int chosen = slot != null ? slot : firstFreeSlot(ticked, target);
            if (chosen < 0 || chosen >= target) {
                throw new AppException("That checkpoint does not exist", HttpStatus.BAD_REQUEST);
            }
            if (!ticked.contains(chosen)) {
                progressRepository.save(new HabitProgressEntity(user, habit, date, chosen));
            }
            syncFullCompletion(user, habit, date);
        } else if (!completionRepository.existsByHabitIdAndCompletionDate(habitId, date)) {
            // Idempotent save
            completionRepository.save(new HabitCompletionEntity(user, habit, date));
        }

        return getDailyChecklist(principal, date);
    }

    @Transactional
    public DailyChecklistResponse uncheckHabit(UserPrincipal principal, UUID habitId, LocalDate date) {
        return uncheckHabit(principal, habitId, date, null);
    }

    @Transactional
    public DailyChecklistResponse uncheckHabit(UserPrincipal principal, UUID habitId, LocalDate date, Integer slot) {
        HabitEntity habit = habitRepository.findByIdAndUserId(habitId, principal.getId())
                .orElseThrow(() -> new AppException("Habit not found", HttpStatus.NOT_FOUND));

        TrackingPeriodEntity period = habit.getPeriod();
        if (period.getStatus() == PeriodStatus.COMPLETED) {
            throw new AppException("\"" + period.getName() + "\" is finished, so its days are locked and can't be ticked or unticked.", HttpStatus.CONFLICT);
        }

        int target = habit.getTargetCount();
        if (target > 1) {
            List<Integer> ticked = progressRepository.findByHabitIdAndProgressDateOrderBySlotAsc(habitId, date).stream()
                    .map(HabitProgressEntity::getSlot).toList();
            int chosen = slot != null ? slot : (ticked.isEmpty() ? -1 : ticked.get(ticked.size() - 1));
            if (chosen >= 0 && ticked.contains(chosen)) {
                progressRepository.deleteByHabitIdAndProgressDateAndSlot(habitId, date, chosen);
                progressRepository.flush();
            }
            UserEntity user = userRepository.findById(principal.getId())
                    .orElseThrow(() -> new AppException("User not found", HttpStatus.NOT_FOUND));
            syncFullCompletion(user, habit, date);
        } else {
            completionRepository.deleteByHabitIdAndCompletionDate(habitId, date);
        }

        return getDailyChecklist(principal, date);
    }

    private int firstFreeSlot(List<Integer> ticked, int target) {
        for (int i = 0; i < target; i++) {
            if (!ticked.contains(i)) return i;
        }
        return -1;
    }

    /** The habit counts as completed for the day only when every tick is done. */
    private void syncFullCompletion(UserEntity user, HabitEntity habit, LocalDate date) {
        int ticks = progressRepository.findByHabitIdAndProgressDateOrderBySlotAsc(habit.getId(), date).size();
        boolean full = ticks >= habit.getTargetCount();
        boolean has = completionRepository.existsByHabitIdAndCompletionDate(habit.getId(), date);
        if (full && !has) {
            completionRepository.save(new HabitCompletionEntity(user, habit, date));
        } else if (!full && has) {
            completionRepository.deleteByHabitIdAndCompletionDate(habit.getId(), date);
        }
    }

    public boolean isHabitEligibleOnDate(HabitEntity habit, LocalDate date) {
        if (date.isBefore(habit.getEffectiveStartDate())) {
            return false;
        }
        if (habit.getArchivedAt() != null) {
            LocalDate archiveDate = LocalDate.ofInstant(habit.getArchivedAt(), ZoneId.systemDefault());
            // The archive day itself is gone too, so a habit you remove disappears right away. Past days stay in history.
            return date.isBefore(archiveDate);
        }
        return true;
    }
}
