package com.lockin.service;

import com.lockin.entity.HabitEntity;
import com.lockin.entity.HabitProgressEntity;
import com.lockin.repository.HabitCompletionRepository;
import com.lockin.repository.HabitProgressRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Partial credit for habits with a daily target.
 * A habit that needs 5 ticks and has 4 counts as 0.8 of a habit in the day's percentage,
 * but it only counts as completed (for "done" counts) at 5 of 5.
 * Streaks are kinder: any tick on a multi-tick habit keeps the streak alive.
 */
@Service
public class HabitProgressService {

    private final HabitCompletionRepository completionRepository;
    private final HabitProgressRepository progressRepository;

    public HabitProgressService(HabitCompletionRepository completionRepository, HabitProgressRepository progressRepository) {
        this.completionRepository = completionRepository;
        this.progressRepository = progressRepository;
    }

    /** Ticked slots per habit for one day, only for habits that need more than one tick. */
    @Transactional(readOnly = true)
    public Map<UUID, List<Integer>> slotsFor(Collection<HabitEntity> habits, LocalDate date) {
        Set<UUID> multi = habits.stream().filter(h -> h.getTargetCount() > 1).map(HabitEntity::getId).collect(Collectors.toSet());
        if (multi.isEmpty()) return Map.of();
        Map<UUID, List<Integer>> out = new HashMap<>();
        for (HabitProgressEntity p : progressRepository.findByHabitIdInAndProgressDate(multi, date)) {
            out.computeIfAbsent(p.getHabit().getId(), k -> new ArrayList<>()).add(p.getSlot());
        }
        out.values().forEach(Collections::sort);
        return out;
    }

    /** Habits that keep the streak alive on a day: fully done, or at least one tick on a multi-tick habit. */
    @Transactional(readOnly = true)
    public int streakCount(List<HabitEntity> eligible, LocalDate date) {
        if (eligible.isEmpty()) return 0;
        Set<UUID> ids = eligible.stream().map(HabitEntity::getId).collect(Collectors.toSet());
        Set<UUID> alive = completionRepository.findByHabitIdInAndCompletionDate(ids, date).stream()
                .map(c -> c.getHabit().getId())
                .collect(Collectors.toSet());
        slotsFor(eligible, date).forEach((id, list) -> { if (!list.isEmpty()) alive.add(id); });
        return alive.size();
    }

    /** Dates with at least one tick for a multi-tick habit. */
    @Transactional(readOnly = true)
    public Set<LocalDate> tickedDates(HabitEntity habit) {
        if (habit.getTargetCount() <= 1) return Set.of();
        return progressRepository.findByHabitId(habit.getId()).stream()
                .map(HabitProgressEntity::getProgressDate)
                .collect(Collectors.toSet());
    }

    /** The day's score in habits, for example 2.8 when two habits are done and a 5-a-day habit has 4 of 5. */
    @Transactional(readOnly = true)
    public double dayCredit(List<HabitEntity> eligible, LocalDate date) {
        if (eligible.isEmpty()) return 0.0;
        Set<UUID> ids = eligible.stream().map(HabitEntity::getId).collect(Collectors.toSet());
        Set<UUID> done = completionRepository.findByHabitIdInAndCompletionDate(ids, date).stream()
                .map(c -> c.getHabit().getId())
                .collect(Collectors.toSet());
        Map<UUID, List<Integer>> slots = slotsFor(eligible, date);

        double credit = 0.0;
        for (HabitEntity h : eligible) {
            if (done.contains(h.getId())) {
                credit += 1.0;
            } else if (h.getTargetCount() > 1) {
                int ticked = Math.min(slots.getOrDefault(h.getId(), List.of()).size(), h.getTargetCount());
                credit += (double) ticked / h.getTargetCount();
            }
        }
        return credit;
    }
}
