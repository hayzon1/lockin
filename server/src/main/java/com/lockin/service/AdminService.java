package com.lockin.service;

import com.lockin.dto.AdminStatsDto;
import com.lockin.dto.AdminUserItemDto;
import com.lockin.entity.AdminAuditLogEntity;
import com.lockin.entity.HabitEntity;
import com.lockin.entity.PeriodStatus;
import com.lockin.entity.TrackingPeriodEntity;
import com.lockin.entity.UserEntity;
import com.lockin.exception.AppException;
import com.lockin.repository.AdminAuditLogRepository;
import com.lockin.repository.HabitCompletionRepository;
import com.lockin.repository.HabitRepository;
import com.lockin.repository.TrackingPeriodRepository;
import com.lockin.repository.UserRepository;
import com.lockin.security.UserPrincipal;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Sort;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class AdminService {

    private static final Logger log = LoggerFactory.getLogger(AdminService.class);

    /** An account counts as inactive after this many days without using the app. */
    public static final int INACTIVE_DAYS = 90;
    /** How long someone has, after the email, to sign in and keep their account. */
    public static final int NOTICE_DAYS = 14;

    private final UserRepository userRepository;
    private final TrackingPeriodRepository periodRepository;
    private final HabitRepository habitRepository;
    private final HabitCompletionRepository completionRepository;
    private final AdminAuditLogRepository auditLogRepository;
    private final EmailService emailService;

    public AdminService(
            UserRepository userRepository,
            TrackingPeriodRepository periodRepository,
            HabitRepository habitRepository,
            HabitCompletionRepository completionRepository,
            AdminAuditLogRepository auditLogRepository,
            EmailService emailService
    ) {
        this.userRepository = userRepository;
        this.periodRepository = periodRepository;
        this.habitRepository = habitRepository;
        this.completionRepository = completionRepository;
        this.auditLogRepository = auditLogRepository;
        this.emailService = emailService;
    }

    @Transactional(readOnly = true)
    public AdminStatsDto getAdminStats(UserPrincipal principal) {
        verifyAdmin(principal);

        long totalUsers = userRepository.count();
        long verifiedUsers = userRepository.countByEmailVerifiedTrue();
        long totalPeriods = periodRepository.count();
        long activePeriods = periodRepository.countByStatus(PeriodStatus.ACTIVE);
        long totalCompletions = completionRepository.count();

        List<UserEntity> allUsers = userRepository.findAll();

        // Gender demographics
        Map<String, Long> genderDistribution = allUsers.stream()
                .collect(Collectors.groupingBy(
                        u -> u.getGender() != null && !u.getGender().trim().isEmpty()
                                ? u.getGender().trim().toUpperCase()
                                : "NOT_SPECIFIED",
                        Collectors.counting()
                ));

        // Average Age
        Double averageAge = allUsers.stream()
                .map(UserEntity::getAge)
                .filter(Objects::nonNull)
                .mapToInt(Integer::intValue)
                .average()
                .stream()
                .boxed()
                .findFirst()
                .orElse(null);

        // Platform completion rate
        Double completionRate = totalUsers > 0 && totalCompletions > 0
                ? Math.min(100.0, ((double) totalCompletions / (Math.max(1, totalPeriods * 10))) * 10.0)
                : 0.0;

        return new AdminStatsDto(
                totalUsers,
                verifiedUsers,
                totalPeriods,
                activePeriods,
                totalCompletions,
                completionRate,
                genderDistribution,
                averageAge
        );
    }

    @Transactional(readOnly = true)
    public List<AdminUserItemDto> getAdminUsers(UserPrincipal principal) {
        verifyAdmin(principal);

        List<UserEntity> users = userRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
        List<AdminUserItemDto> result = new ArrayList<>();

        for (UserEntity user : users) {
            Optional<TrackingPeriodEntity> activePeriodOpt = periodRepository.findByUserIdAndStatus(user.getId(), PeriodStatus.ACTIVE);
            String activePeriodName = activePeriodOpt.map(TrackingPeriodEntity::getName).orElse(null);
            Integer activePeriodDays = activePeriodOpt.map(p -> (int) ChronoUnit.DAYS.between(p.getStartDate(), p.getEndDate()) + 1).orElse(null);

            List<HabitEntity> habits = habitRepository.findByUserId(user.getId());
            int totalHabits = habits.size();

            int totalCompletions = 0;
            for (HabitEntity h : habits) {
                totalCompletions += completionRepository.countByHabitId(h.getId());
            }

            AdminUserItemDto item = new AdminUserItemDto(
                    user.getId(),
                    user.getEmail(),
                    user.getFullName(),
                    user.getAge(),
                    user.getGender(),
                    user.getRole(),
                    user.isEmailVerified(),
                    user.getCreatedAt(),
                    activePeriodName,
                    activePeriodDays,
                    totalHabits,
                    totalCompletions,
                    0 // streak placeholder
            );
            item.setLastActiveAt(user.getLastActiveAt());
            item.setDeletionScheduledAt(user.getDeletionScheduledAt());
            result.add(item);
        }

        return result;
    }

    @Transactional
    public void updateUserRole(UserPrincipal principal, UUID targetUserId, String newRole) {
        verifyAdmin(principal);

        if (!"ADMIN".equalsIgnoreCase(newRole) && !"USER".equalsIgnoreCase(newRole)) {
            throw new AppException("Invalid role. Must be 'ADMIN' or 'USER'", HttpStatus.BAD_REQUEST);
        }

        UserEntity user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new AppException("User not found", HttpStatus.NOT_FOUND));

        user.setRole(newRole.toUpperCase());
        userRepository.save(user);
    }

    /** Deletes an account now. For spam or abuse; inactive accounts go through scheduleDeletion. */
    @Transactional
    public void deleteUser(UserPrincipal principal, UUID targetUserId, String confirmEmail) {
        verifyAdmin(principal);
        if (principal.getId().equals(targetUserId)) {
            throw new AppException("You can't delete your own account here. Use Settings instead.", HttpStatus.BAD_REQUEST);
        }
        UserEntity user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new AppException("User not found", HttpStatus.NOT_FOUND));
        if ("ADMIN".equalsIgnoreCase(user.getRole())) {
            throw new AppException("This account is an admin. Remove their admin role first.", HttpStatus.CONFLICT);
        }
        if (confirmEmail == null || !user.getEmail().equalsIgnoreCase(confirmEmail.trim())) {
            throw new AppException("The email you typed doesn't match this account.", HttpStatus.BAD_REQUEST);
        }
        audit(principal.getId(), "DELETE_USER", user);
        userRepository.delete(user);
    }

    /**
     * Gives each chosen inactive account NOTICE_DAYS to come back, and emails them.
     * Skips admins, yourself, accounts already scheduled and anyone active in the last INACTIVE_DAYS.
     */
    @Transactional
    public Map<String, Integer> scheduleDeletion(UserPrincipal principal, List<UUID> userIds) {
        verifyAdmin(principal);
        if (userIds == null || userIds.isEmpty()) {
            throw new AppException("Pick at least one account.", HttpStatus.BAD_REQUEST);
        }
        Instant deleteOn = Instant.now().plus(NOTICE_DAYS, ChronoUnit.DAYS);
        Instant inactiveBefore = Instant.now().minus(INACTIVE_DAYS, ChronoUnit.DAYS);
        List<String> notify = new ArrayList<>();
        int skipped = 0;
        for (UUID id : new LinkedHashSet<>(userIds)) {
            UserEntity user = userRepository.findById(id).orElse(null);
            boolean eligible = user != null
                    && !principal.getId().equals(id)
                    && !"ADMIN".equalsIgnoreCase(user.getRole())
                    && user.getDeletionScheduledAt() == null
                    && user.getLastActiveAt() != null
                    && user.getLastActiveAt().isBefore(inactiveBefore);
            if (eligible && userRepository.scheduleDeletion(id, deleteOn) == 1) {
                audit(principal.getId(), "SCHEDULE_DELETION", user);
                notify.add(user.getEmail());
            } else {
                skipped++;
            }
        }
        // Email only once the schedule is saved.
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                for (String email : notify) {
                    try {
                        emailService.sendDeletionNotice(email, deleteOn);
                    } catch (Exception e) {
                        log.warn("Deletion notice to one account failed: {}", e.getMessage());
                    }
                }
            }
        });
        return Map.of("scheduled", notify.size(), "skipped", skipped);
    }

    @Transactional
    public void cancelDeletion(UserPrincipal principal, UUID targetUserId) {
        verifyAdmin(principal);
        UserEntity user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new AppException("User not found", HttpStatus.NOT_FOUND));
        if (userRepository.cancelDeletion(targetUserId) == 1 && user.getDeletionScheduledAt() != null) {
            audit(principal.getId(), "CANCEL_DELETION", user);
        }
    }

    /** Every night at 3am Lagos time, deletes accounts whose notice ran out without them coming back. */
    @Scheduled(cron = "0 0 3 * * *", zone = "Africa/Lagos")
    @Transactional
    public void deleteExpiredAccounts() {
        List<UUID> due = userRepository.findDueForDeletion();
        for (UUID id : due) {
            userRepository.findById(id).ifPresent(user -> {
                audit(null, "AUTO_DELETE", user);
                userRepository.delete(user);
            });
        }
        if (!due.isEmpty()) log.info("Deleted {} inactive account(s) after their notice ran out", due.size());
    }

    private void audit(UUID adminId, String action, UserEntity target) {
        auditLogRepository.save(new AdminAuditLogEntity(adminId, action, target.getId(), hashEmail(target.getEmail())));
    }

    private static String hashEmail(String email) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(email.trim().toLowerCase().getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            return null;
        }
    }

    private void verifyAdmin(UserPrincipal principal) {
        if (principal == null) {
            throw new AppException("Authentication required", HttpStatus.UNAUTHORIZED);
        }
        if (!"ADMIN".equalsIgnoreCase(principal.getRole())) {
            throw new AppException("Access denied: Administrator privileges required", HttpStatus.FORBIDDEN);
        }
    }
}
