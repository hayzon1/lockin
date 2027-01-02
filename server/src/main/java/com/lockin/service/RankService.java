package com.lockin.service;

import com.lockin.dto.AwardDtos.RunAwardDto;
import com.lockin.dto.GrowthPointDto;
import com.lockin.dto.RankDto;
import com.lockin.entity.TrackingPeriodEntity;
import com.lockin.entity.UserEntity;
import com.lockin.exception.AppException;
import com.lockin.repository.TrackingPeriodRepository;
import com.lockin.repository.UserRepository;
import com.lockin.security.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * LOCKIN ranks, like the old 2go ladder: XP from showing up, a new rank as it grows.
 *
 * Each day with habits due is worth up to a maximum that grows with how many habits were due
 * (1 habit: 4, 2: 6, 3: 8, 4: 9, 5 or more: 10), times that day's completion. A perfect day adds
 * half the maximum again. Each trophy earned adds a one-off bonus. Days are counted once even when
 * two runs overlap. Nothing is stored except the rank-up shows already seen.
 */
@Service
public class RankService {

    public static final List<String> NAMES = List.of(
            "Novice", "Enthusiast", "Amateur", "Regular", "Consistent",
            "Locked In", "Disciplined", "Elite", "Bulletproof", "Legend");
    public static final List<Integer> THRESHOLDS = List.of(0, 50, 150, 350, 700, 1200, 2000, 3200, 5000, 8000);
    private static final Map<Integer, Integer> TROPHY_XP = Map.of(7, 25, 14, 50, 21, 75, 30, 100, 60, 200, 90, 300);

    private final TrackingPeriodRepository periodRepository;
    private final AnalyticsService analyticsService;
    private final AwardService awardService;
    private final UserRepository userRepository;

    public RankService(TrackingPeriodRepository periodRepository, AnalyticsService analyticsService,
                       AwardService awardService, UserRepository userRepository) {
        this.periodRepository = periodRepository;
        this.analyticsService = analyticsService;
        this.awardService = awardService;
        this.userRepository = userRepository;
    }

    /** The most XP a full day can give, by how many habits were due. */
    static double dayMax(int habitsDue) {
        if (habitsDue <= 0) return 0;
        return switch (habitsDue) {
            case 1 -> 4;
            case 2 -> 6;
            case 3 -> 8;
            case 4 -> 9;
            default -> 10;
        };
    }

    static double dayXp(int habitsDue, double percentage) {
        double max = dayMax(habitsDue);
        double xp = max * Math.max(0, Math.min(100, percentage)) / 100.0;
        if (percentage >= 100.0) xp += max / 2.0;
        return xp;
    }

    public static int rankFor(int xp) {
        int r = 0;
        for (int i = 0; i < THRESHOLDS.size(); i++) if (xp >= THRESHOLDS.get(i)) r = i;
        return r;
    }

    @Transactional(readOnly = true)
    public RankDto get(UserPrincipal principal) {
        UUID userId = principal.getId();
        LocalDate today = LocalDate.now();

        // Best XP per date across runs, so overlapping runs never count a day twice.
        Map<LocalDate, Double> byDay = new HashMap<>();
        for (TrackingPeriodEntity period : periodRepository.findByUserIdOrderByStartDateDesc(userId)) {
            if (period.getStartDate().isAfter(today)) continue;
            for (GrowthPointDto g : analyticsService.getGrowthTrajectory(principal, period.getId())) {
                if (g.isFuture() || g.getEligibleCount() <= 0 || g.getCompletionPercentage() == null) continue;
                byDay.merge(g.getDate(), dayXp(g.getEligibleCount(), g.getCompletionPercentage()), Math::max);
            }
        }
        double total = byDay.values().stream().mapToDouble(Double::doubleValue).sum();
        for (RunAwardDto run : awardService.list(principal)) {
            if (run.earned() && run.tier() != null) total += TROPHY_XP.getOrDefault(run.tier(), 0);
        }
        int xp = (int) Math.floor(total);
        int todayXp = (int) Math.floor(byDay.getOrDefault(today, 0.0));

        int rank = rankFor(xp);
        boolean top = rank == NAMES.size() - 1;
        int seen = userRepository.findById(userId).map(UserEntity::getRankSeen).orElse(0);
        return new RankDto(xp, rank, NAMES.get(rank),
                top ? null : rank + 1, top ? null : NAMES.get(rank + 1), top ? null : THRESHOLDS.get(rank + 1),
                THRESHOLDS.get(rank), todayXp, seen);
    }

    /** Remembers that the rank-up show for this rank was seen. Never goes down. */
    @Transactional
    public void markSeen(UserPrincipal principal, int rank) {
        if (rank < 0 || rank >= NAMES.size()) throw new AppException("Unknown rank", HttpStatus.BAD_REQUEST);
        UserEntity user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new AppException("User not found", HttpStatus.NOT_FOUND));
        if (rank > user.getRankSeen()) {
            user.setRankSeen(rank);
            userRepository.save(user);
        }
    }
}
