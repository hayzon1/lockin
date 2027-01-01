package com.lockin.service;

import com.lockin.dto.QuitDtos.*;
import com.lockin.entity.QuitHabitEntity;
import com.lockin.entity.QuitSlipEntity;
import com.lockin.entity.QuitVaultEntity;
import com.lockin.entity.UserEntity;
import com.lockin.exception.AppException;
import com.lockin.repository.QuitHabitRepository;
import com.lockin.repository.QuitSlipRepository;
import com.lockin.repository.QuitVaultRepository;
import com.lockin.repository.UserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Quit habits: bad habits the user is breaking, kept behind a PIN.
 *
 * Unlocking with the PIN returns a short-lived vault token (sent back in the
 * X-Vault-Token header). Every habit endpoint checks it, so the data stays locked
 * even to someone holding the session cookie. Changing the PIN invalidates old tokens.
 */
@Service
public class QuitService {

    private static final Pattern PIN = Pattern.compile("^\\d{4,6}$");
    private static final int MAX_ATTEMPTS = 5;
    private static final Duration LOCKOUT = Duration.ofMinutes(15);
    private static final Duration SESSION = Duration.ofMinutes(15);
    private static final int MAX_HABITS = 20;
    private static final int RECENT_SLIPS = 10;
    private static final int[] MILESTONES = {1, 3, 7, 14, 30, 60, 90, 180, 365, 730, 1095};
    private static final LocalDate EARLIEST = LocalDate.of(2000, 1, 1);

    private final QuitVaultRepository vaults;
    private final QuitHabitRepository habits;
    private final QuitSlipRepository slips;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final SecretKey vaultKey;

    public QuitService(
            QuitVaultRepository vaults,
            QuitHabitRepository habits,
            QuitSlipRepository slips,
            UserRepository users,
            PasswordEncoder passwordEncoder,
            @Value("${app.jwt.secret:404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970}") String secret
    ) {
        this.vaults = vaults;
        this.habits = habits;
        this.slips = slips;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.vaultKey = deriveKey(secret);
    }

    // ---- PIN and vault token ----

    @Transactional(readOnly = true)
    public StatusResponse status(UUID userId) {
        return vaults.findById(userId)
                .map(v -> new StatusResponse(true, isLocked(v) ? v.getLockedUntil() : null, v.getPinLength()))
                .orElse(new StatusResponse(false, null, null));
    }

    @Transactional
    public UnlockResponse setPin(UUID userId, String pin) {
        if (vaults.existsById(userId)) {
            throw new AppException("A PIN is already set. Unlock with it, or reset it with your password.", HttpStatus.CONFLICT);
        }
        QuitVaultEntity vault = new QuitVaultEntity(userId, passwordEncoder.encode(validPin(pin)));
        vault.setPinChangedAt(nowMillis());
        vault.setPinLength(pin.length());
        return issue(vaults.save(vault));
    }

    // Wrong attempts must be saved even though we throw, so no rollback for AppException.
    @Transactional(noRollbackFor = AppException.class)
    public UnlockResponse unlock(UUID userId, String pin) {
        QuitVaultEntity vault = vaults.findById(userId)
                .orElseThrow(() -> new AppException("Set a PIN first.", HttpStatus.NOT_FOUND));
        if (isLocked(vault)) {
            throw new AppException(lockoutMessage(vault), HttpStatus.TOO_MANY_REQUESTS);
        }
        if (pin == null || !passwordEncoder.matches(pin, vault.getPinHash())) {
            int attempts = vault.getFailedAttempts() + 1;
            if (attempts >= MAX_ATTEMPTS) {
                vault.setFailedAttempts(0);
                vault.setLockedUntil(Instant.now().plus(LOCKOUT));
                vaults.save(vault);
                throw new AppException(lockoutMessage(vault), HttpStatus.TOO_MANY_REQUESTS);
            }
            vault.setFailedAttempts(attempts);
            vaults.save(vault);
            int left = MAX_ATTEMPTS - attempts;
            throw new AppException("Wrong PIN. " + left + (left == 1 ? " try" : " tries") + " left.", HttpStatus.UNAUTHORIZED);
        }
        vault.setFailedAttempts(0);
        vault.setLockedUntil(null);
        if (vault.getPinLength() == null) vault.setPinLength(pin.length()); // older PINs learn their length here
        return issue(vaults.save(vault));
    }

    @Transactional
    public UnlockResponse resetPin(UUID userId, String password, String newPin) {
        UserEntity user = users.findById(userId)
                .orElseThrow(() -> new AppException("Account not found", HttpStatus.NOT_FOUND));
        if (password == null || !passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new AppException("That password is not right.", HttpStatus.UNAUTHORIZED);
        }
        String hash = passwordEncoder.encode(validPin(newPin));
        QuitVaultEntity vault = vaults.findById(userId).orElseGet(() -> new QuitVaultEntity(userId, hash));
        vault.setPinHash(hash);
        vault.setPinChangedAt(nowMillis());
        vault.setPinLength(newPin.length());
        vault.setFailedAttempts(0);
        vault.setLockedUntil(null);
        return issue(vaults.save(vault));
    }

    // ---- Habits ----

    @Transactional(readOnly = true)
    public List<HabitDto> list(UUID userId, String token, LocalDate today) {
        requireVault(userId, token);
        LocalDate day = clampToday(today);
        List<QuitHabitEntity> active = habits.findByUserIdAndArchivedAtIsNullOrderByCreatedAtAsc(userId);
        Map<UUID, List<QuitSlipEntity>> byHabit = slipsFor(active.stream().map(QuitHabitEntity::getId).toList());
        return active.stream().map(h -> toDto(h, byHabit.getOrDefault(h.getId(), List.of()), day)).toList();
    }

    @Transactional
    public HabitDto create(UUID userId, String token, CreateHabitRequest req) {
        requireVault(userId, token);
        if (habits.countByUserIdAndArchivedAtIsNull(userId) >= MAX_HABITS) {
            throw new AppException("You can track up to " + MAX_HABITS + " habits here.", HttpStatus.BAD_REQUEST);
        }
        LocalDate today = clampToday(null);
        LocalDate startedOn = req.startedOn() == null ? today : req.startedOn();
        checkDate(startedOn, "Start date");

        QuitHabitEntity habit = new QuitHabitEntity();
        habit.setUserId(userId);
        habit.setName(req.name().trim());
        habit.setWhy(blankToNull(req.why()));
        habit.setStartedOn(startedOn);
        habit = habits.save(habit);
        return toDto(habit, List.of(), clampToday(startedOn.isAfter(today) ? startedOn : today));
    }

    @Transactional
    public void archive(UUID userId, String token, UUID habitId) {
        requireVault(userId, token);
        QuitHabitEntity habit = ownedHabit(userId, habitId);
        habit.setArchivedAt(Instant.now());
        habits.save(habit);
    }

    @Transactional
    public HabitDto slip(UUID userId, String token, UUID habitId, SlipRequest req) {
        requireVault(userId, token);
        QuitHabitEntity habit = ownedHabit(userId, habitId);
        if (habit.getArchivedAt() != null) {
            throw new AppException("This habit is archived.", HttpStatus.BAD_REQUEST);
        }
        LocalDate today = clampToday(req.today());
        LocalDate date = req.date() == null ? today : req.date();
        checkDate(date, "Slip date");
        if (date.isBefore(habit.getStartedOn())) {
            throw new AppException("A slip cannot be before the day you started.", HttpStatus.BAD_REQUEST);
        }

        QuitSlipEntity slip = new QuitSlipEntity();
        slip.setUserId(userId);
        slip.setHabitId(habitId);
        slip.setSlippedOn(date);
        slip.setNote(blankToNull(req.note()));
        slips.save(slip);
        return toDto(habit, slipsFor(List.of(habitId)).getOrDefault(habitId, List.of()), today);
    }

    @Transactional
    public HabitDto deleteSlip(UUID userId, String token, UUID slipId, LocalDate today) {
        requireVault(userId, token);
        QuitSlipEntity slip = slips.findByIdAndUserId(slipId, userId)
                .orElseThrow(() -> new AppException("Slip not found", HttpStatus.NOT_FOUND));
        UUID habitId = slip.getHabitId();
        slips.delete(slip);
        slips.flush();
        QuitHabitEntity habit = ownedHabit(userId, habitId);
        return toDto(habit, slipsFor(List.of(habitId)).getOrDefault(habitId, List.of()), clampToday(today));
    }

    // ---- Helpers ----

    private HabitDto toDto(QuitHabitEntity h, List<QuitSlipEntity> habitSlips, LocalDate today) {
        // Every reset point, in order: the start day, then each slip on or after it.
        List<LocalDate> resets = new ArrayList<>();
        resets.add(h.getStartedOn());
        habitSlips.stream()
                .map(QuitSlipEntity::getSlippedOn)
                .filter(d -> !d.isBefore(h.getStartedOn()))
                .sorted()
                .forEach(resets::add);

        LocalDate cleanSince = resets.get(resets.size() - 1);
        long daysClean = Math.max(0, ChronoUnit.DAYS.between(cleanSince, today));
        long longest = daysClean;
        for (int i = 1; i < resets.size(); i++) {
            longest = Math.max(longest, ChronoUnit.DAYS.between(resets.get(i - 1), resets.get(i)));
        }

        Integer next = null;
        for (int m : MILESTONES) {
            if (m > daysClean) {
                next = m;
                break;
            }
        }

        List<SlipDto> recent = new ArrayList<>();
        for (int i = habitSlips.size() - 1; i >= 0 && recent.size() < RECENT_SLIPS; i--) {
            QuitSlipEntity s = habitSlips.get(i);
            recent.add(new SlipDto(s.getId(), s.getSlippedOn(), s.getNote()));
        }
        boolean slippedToday = habitSlips.stream().anyMatch(s -> s.getSlippedOn().equals(today));

        return new HabitDto(h.getId(), h.getName(), h.getWhy(), h.getStartedOn(), cleanSince,
                daysClean, longest, habitSlips.size(), slippedToday, next, recent);
    }

    private Map<UUID, List<QuitSlipEntity>> slipsFor(List<UUID> habitIds) {
        Map<UUID, List<QuitSlipEntity>> map = new HashMap<>();
        if (habitIds.isEmpty()) return map;
        for (QuitSlipEntity s : slips.findByHabitIdInOrderBySlippedOnAscCreatedAtAsc(habitIds)) {
            map.computeIfAbsent(s.getHabitId(), k -> new ArrayList<>()).add(s);
        }
        return map;
    }

    private QuitHabitEntity ownedHabit(UUID userId, UUID habitId) {
        return habits.findByIdAndUserId(habitId, userId)
                .orElseThrow(() -> new AppException("Habit not found", HttpStatus.NOT_FOUND));
    }

    private void requireVault(UUID userId, String token) {
        if (token == null || token.isBlank()) {
            throw new AppException("Your quit space is locked. Enter your PIN.", HttpStatus.UNAUTHORIZED);
        }
        QuitVaultEntity vault = vaults.findById(userId)
                .orElseThrow(() -> new AppException("Set a PIN first.", HttpStatus.UNAUTHORIZED));
        try {
            Claims claims = Jwts.parser().verifyWith(vaultKey).build().parseSignedClaims(token).getPayload();
            boolean ok = userId.toString().equals(claims.getSubject())
                    && "quit".equals(claims.get("typ", String.class))
                    && Long.valueOf(vault.getPinChangedAt().toEpochMilli()).equals(claims.get("pv", Long.class));
            if (!ok) throw new JwtException("mismatch");
        } catch (JwtException | IllegalArgumentException e) {
            throw new AppException("Your quit space locked again. Enter your PIN.", HttpStatus.UNAUTHORIZED);
        }
    }

    private UnlockResponse issue(QuitVaultEntity vault) {
        Instant now = Instant.now();
        Instant expires = now.plus(SESSION);
        String token = Jwts.builder()
                .subject(vault.getUserId().toString())
                .claim("typ", "quit")
                .claim("pv", vault.getPinChangedAt().toEpochMilli())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expires))
                .signWith(vaultKey)
                .compact();
        return new UnlockResponse(token, expires);
    }

    private static boolean isLocked(QuitVaultEntity v) {
        return v.getLockedUntil() != null && Instant.now().isBefore(v.getLockedUntil());
    }

    private static String lockoutMessage(QuitVaultEntity v) {
        long mins = Math.max(1, (Duration.between(Instant.now(), v.getLockedUntil()).toSeconds() + 59) / 60);
        return "Too many wrong PINs. Try again in " + mins + (mins == 1 ? " minute." : " minutes.");
    }

    private static String validPin(String pin) {
        if (pin == null || !PIN.matcher(pin).matches()) {
            throw new AppException("Your PIN must be 4 to 6 digits.", HttpStatus.BAD_REQUEST);
        }
        return pin;
    }

    // The client sends its own local date. Trust it only within a day of UTC.
    private static LocalDate clampToday(LocalDate clientToday) {
        LocalDate utc = LocalDate.now(ZoneOffset.UTC);
        if (clientToday == null || clientToday.isBefore(utc.minusDays(1)) || clientToday.isAfter(utc.plusDays(1))) {
            return utc;
        }
        return clientToday;
    }

    private static void checkDate(LocalDate date, String label) {
        LocalDate latest = LocalDate.now(ZoneOffset.UTC).plusDays(1);
        if (date.isBefore(EARLIEST) || date.isAfter(latest)) {
            throw new AppException(label + " cannot be in the future.", HttpStatus.BAD_REQUEST);
        }
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    // Stored timestamps keep microseconds at most, so compare at millisecond precision.
    private static Instant nowMillis() {
        return Instant.now().truncatedTo(ChronoUnit.MILLIS);
    }

    // A separate key from session JWTs, so a session token can never pass as a vault token.
    private static SecretKey deriveKey(String secret) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest((secret + "|lockin-quit-vault").getBytes(StandardCharsets.UTF_8));
            return Keys.hmacShaKeyFor(digest);
        } catch (Exception e) {
            throw new IllegalStateException("Could not set up the quit vault key", e);
        }
    }
}
