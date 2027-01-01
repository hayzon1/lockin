package com.lockin.service;

import com.lockin.dto.CreatePeriodRequest;
import com.lockin.dto.HabitDto;
import com.lockin.dto.PeriodResponse;
import com.lockin.dto.UpdatePeriodRequest;
import com.lockin.entity.HabitCompletionEntity;
import com.lockin.entity.HabitEntity;
import com.lockin.entity.HabitProgressEntity;
import com.lockin.entity.PeriodStatus;
import com.lockin.entity.TrackingPeriodEntity;
import com.lockin.entity.UserEntity;
import com.lockin.exception.AppException;
import com.lockin.repository.HabitCompletionRepository;
import com.lockin.repository.HabitProgressRepository;
import com.lockin.repository.TrackingPeriodRepository;
import com.lockin.repository.UserRepository;
import com.lockin.security.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class PeriodService {

    private final TrackingPeriodRepository periodRepository;
    private final UserRepository userRepository;

    private final HabitCompletionRepository completionRepository;
    private final HabitProgressRepository progressRepository;

    public PeriodService(
            TrackingPeriodRepository periodRepository,
            UserRepository userRepository,
            HabitCompletionRepository completionRepository,
            HabitProgressRepository progressRepository
    ) {
        this.periodRepository = periodRepository;
        this.userRepository = userRepository;
        this.completionRepository = completionRepository;
        this.progressRepository = progressRepository;
    }

    @Transactional
    public PeriodResponse createPeriod(UserPrincipal principal, CreatePeriodRequest request) {
        LocalDate startDate = request.getStartDate();
        LocalDate endDate = request.resolveEndDate();

        if (startDate.isAfter(endDate)) {
            throw new AppException("Start date must be before or equal to end date");
        }

        UUID userId = principal.getId();
        TrackingPeriodEntity previous = periodRepository.findByUserIdAndStatus(userId, PeriodStatus.ACTIVE).orElse(null);
        if (previous != null) {
            if (!Boolean.TRUE.equals(request.getCompleteActive())) {
                throw new AppException("You already have an active habit run. Finish it first, or tick the box to finish it and start this one. Your old data stays.", HttpStatus.CONFLICT);
            }
            // Finishing is not deleting: every tick, streak and story of the old period stays.
            previous.setStatus(PeriodStatus.COMPLETED);
            // Flush now so the old run is no longer ACTIVE before the new one is inserted.
            periodRepository.saveAndFlush(previous);
        }

        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException("User not found", HttpStatus.NOT_FOUND));

        TrackingPeriodEntity period = new TrackingPeriodEntity(
                user,
                request.getName().trim(),
                request.getDescription() != null ? request.getDescription().trim() : null,
                startDate,
                endDate
        );

        List<HabitEntity> habits = new ArrayList<>();
        java.util.Map<HabitEntity, HabitEntity> carried = new java.util.LinkedHashMap<>();
        int order = 0;
        if (previous != null && Boolean.TRUE.equals(request.getCarryOverHabits())) {
            for (HabitEntity old : previous.getHabits()) {
                if (old.isArchived()) continue;
                HabitEntity copy = new HabitEntity(user, period, old.getName(), startDate, order++);
                copy.setDescription(old.getDescription());
                copy.setCategory(old.getCategory());
                copy.setTwoMinuteVersion(old.getTwoMinuteVersion());
                copy.setHabitStackCue(old.getHabitStackCue());
                copy.setGoal(old.getGoal());
                copy.setTargetCount(old.getTargetCount());
                copy.setCheckpointList(old.getCheckpointList());
                copy.setReminderMode(old.getReminderMode());
                copy.setReminderTimes(old.getReminderTimes());
                habits.add(copy);
                carried.put(old, copy);
            }
        }
        if (request.getHabits() != null && !request.getHabits().isEmpty()) {
            for (var nh : request.getHabits()) {
                if (nh == null || nh.name() == null || nh.name().trim().isEmpty()) continue;
                HabitEntity habit = new HabitEntity(user, period, nh.name().trim(), startDate, order++);
                if (nh.targetCount() != null) habit.setTargetCount(Math.max(1, Math.min(12, nh.targetCount())));
                habits.add(habit);
            }
        } else if (request.getHabitNames() != null && !request.getHabitNames().isEmpty()) {
            for (String rawName : request.getHabitNames()) {
                if (rawName != null && !rawName.trim().isEmpty()) {
                    HabitEntity habit = new HabitEntity(user, period, rawName.trim(), startDate, order++);
                    habits.add(habit);
                }
            }
        }
        if (!habits.isEmpty()) period.setHabits(habits);

        TrackingPeriodEntity saved = periodRepository.save(period);
        copyRecentTicks(user, carried, startDate);
        return toResponse(saved);
    }

    /**
     * Ticks made from the new start date up to today are copied onto the carried-over habits,
     * so starting a new period halfway through the day does not wipe today's progress.
     * The old period keeps its own copy, so nothing is lost there.
     */
    private void copyRecentTicks(UserEntity user, java.util.Map<HabitEntity, HabitEntity> carried, LocalDate from) {
        LocalDate today = LocalDate.now();
        if (from.isAfter(today)) return;
        for (var pair : carried.entrySet()) {
            HabitEntity old = pair.getKey();
            HabitEntity copy = pair.getValue();
            for (HabitCompletionEntity c : completionRepository.findByHabitIdOrderByCompletionDateAsc(old.getId())) {
                LocalDate d = c.getCompletionDate();
                if (!d.isBefore(from) && !d.isAfter(today)) {
                    completionRepository.save(new HabitCompletionEntity(user, copy, d));
                }
            }
            for (HabitProgressEntity p : progressRepository.findByHabitId(old.getId())) {
                LocalDate d = p.getProgressDate();
                if (!d.isBefore(from) && !d.isAfter(today)) {
                    progressRepository.save(new HabitProgressEntity(user, copy, d, p.getSlot()));
                }
            }
        }
    }

    @Transactional(readOnly = true)
    public PeriodResponse getActivePeriod(UserPrincipal principal) {
        return periodRepository.findByUserIdAndStatus(principal.getId(), PeriodStatus.ACTIVE)
                .map(this::toResponse)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public PeriodResponse getPeriodById(UserPrincipal principal, UUID periodId) {
        return periodRepository.findByIdAndUserId(periodId, principal.getId())
                .map(this::toResponse)
                .orElseThrow(() -> new AppException("Habit run not found", HttpStatus.NOT_FOUND));
    }

    @Transactional(readOnly = true)
    public List<PeriodResponse> getUserPeriods(UserPrincipal principal) {
        return periodRepository.findByUserIdOrderByStartDateDesc(principal.getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public PeriodResponse updatePeriod(UserPrincipal principal, UUID periodId, UpdatePeriodRequest request) {
        TrackingPeriodEntity period = periodRepository.findByIdAndUserId(periodId, principal.getId())
                .orElseThrow(() -> new AppException("Habit run not found", HttpStatus.NOT_FOUND));

        // Renaming is always allowed, including finished periods. Ticks and dates stay untouched.
        if (request.getName() != null && !request.getName().trim().isEmpty()) {
            period.setName(request.getName().trim());
        }
        if (request.getDescription() != null) {
            period.setDescription(request.getDescription().trim());
        }

        TrackingPeriodEntity updated = periodRepository.save(period);
        return toResponse(updated);
    }

    @Transactional
    public PeriodResponse completePeriod(UserPrincipal principal, UUID periodId) {
        TrackingPeriodEntity period = periodRepository.findByIdAndUserId(periodId, principal.getId())
                .orElseThrow(() -> new AppException("Habit run not found", HttpStatus.NOT_FOUND));

        period.setStatus(PeriodStatus.COMPLETED);
        TrackingPeriodEntity updated = periodRepository.save(period);
        return toResponse(updated);
    }

    /** Removes the period with its habits, ticks and progress. Cannot be undone. */
    @Transactional
    public void deletePeriod(UserPrincipal principal, UUID periodId) {
        TrackingPeriodEntity period = periodRepository.findByIdAndUserId(periodId, principal.getId())
                .orElseThrow(() -> new AppException("Habit run not found", HttpStatus.NOT_FOUND));
        periodRepository.delete(period);
    }

    private PeriodResponse toResponse(TrackingPeriodEntity entity) {
        LocalDate today = LocalDate.now();
        long totalDays = ChronoUnit.DAYS.between(entity.getStartDate(), entity.getEndDate()) + 1;

        long daysElapsed = 0;
        if (!today.isBefore(entity.getStartDate())) {
            daysElapsed = Math.min(totalDays, ChronoUnit.DAYS.between(entity.getStartDate(), today) + 1);
        }

        long daysRemaining = 0;
        if (!today.isAfter(entity.getEndDate())) {
            daysRemaining = ChronoUnit.DAYS.between(today, entity.getEndDate()) + 1;
        }

        List<HabitDto> habitDtos = entity.getHabits() != null
                ? entity.getHabits().stream()
                .map(h -> new HabitDto(
                        h.getId(),
                        h.getName(),
                        h.getDescription(),
                        h.getCategory(),
                        h.getDisplayOrder(),
                        h.getEffectiveStartDate(),
                        h.isArchived(),
                        h.getGoal() != null ? h.getGoal().getId() : null,
                        h.getGoal() != null ? h.getGoal().getTitle() : null,
                        h.getTwoMinuteVersion(),
                        h.getHabitStackCue()
                ).withTarget(h.getTargetCount(), h.getCheckpointList()))
                .toList()
                : List.of();

        return new PeriodResponse(
                entity.getId(),
                entity.getName(),
                entity.getDescription(),
                entity.getStartDate(),
                entity.getEndDate(),
                entity.getStatus(),
                totalDays,
                daysElapsed,
                daysRemaining,
                habitDtos,
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
