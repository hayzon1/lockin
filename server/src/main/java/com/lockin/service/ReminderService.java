package com.lockin.service;

import com.lockin.dto.DailyChecklistResponse;
import com.lockin.dto.ReminderSettingsDto;
import com.lockin.dto.ReminderSettingsRequest;
import com.lockin.entity.ReminderSettingsEntity;
import com.lockin.entity.UserEntity;
import com.lockin.exception.AppException;
import com.lockin.entity.TodoTaskEntity;
import com.lockin.repository.HabitCompletionRepository;
import com.lockin.repository.ReminderSettingsRepository;
import com.lockin.repository.TodoTaskRepository;
import com.lockin.repository.UserRepository;
import com.lockin.security.UserPrincipal;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.DateTimeException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Phone notifications: habit reminder, evening story, today's lesson and prayer times. */
@Service
public class ReminderService {

    private static final Logger log = LoggerFactory.getLogger(ReminderService.class);

    /** A reminder is only sent within this many minutes after its time, so a restart never sends one at midnight. */
    private static final int SEND_WINDOW_MINUTES = 180;

    private final ReminderSettingsRepository settingsRepository;
    private final UserRepository userRepository;
    private final PushNotificationService pushService;
    private final DailyTrackingService dailyTrackingService;
    private final DailyStoryService storyService;
    private final LearningPlanService learningPlanService;
    private final PrayerTimesService prayerTimesService;
    private final TodoTaskRepository taskRepository;
    private final HabitCompletionRepository completionRepository;
    private final HabitProgressService habitProgressService;
    private final com.lockin.repository.HabitRepository habitRepository;

    public ReminderService(
            ReminderSettingsRepository settingsRepository,
            UserRepository userRepository,
            PushNotificationService pushService,
            DailyTrackingService dailyTrackingService,
            DailyStoryService storyService,
            LearningPlanService learningPlanService,
            PrayerTimesService prayerTimesService,
            TodoTaskRepository taskRepository,
            HabitCompletionRepository completionRepository,
            HabitProgressService habitProgressService,
            com.lockin.repository.HabitRepository habitRepository
    ) {
        this.completionRepository = completionRepository;
        this.habitProgressService = habitProgressService;
        this.habitRepository = habitRepository;
        this.taskRepository = taskRepository;
        this.storyService = storyService;
        this.learningPlanService = learningPlanService;
        this.prayerTimesService = prayerTimesService;
        this.settingsRepository = settingsRepository;
        this.userRepository = userRepository;
        this.pushService = pushService;
        this.dailyTrackingService = dailyTrackingService;
    }

    public ReminderSettingsDto get(UUID userId) {
        ReminderSettingsEntity s = settingsRepository.findById(userId).orElseGet(() -> new ReminderSettingsEntity(userId));
        return new ReminderSettingsDto(s.isEnabled(), s.getReminderTime(), s.getTimeZone(), pushService.hasDevice(userId),
                s.isHabitEnabled(), s.isStoryEnabled(), s.getStoryTime(), s.isLessonEnabled(), s.getLessonTime(),
                s.isPrayerEnabled(), s.getPrayerCity(), s.getPrayerCountry(), s.isTaskEnabled(), s.getTaskDigestTime(),
                s.getWakeTime(), s.getSleepTime());
    }

    public ReminderSettingsDto save(UUID userId, ReminderSettingsRequest req) {
        try {
            ZoneId.of(req.timeZone());
        } catch (DateTimeException ex) {
            throw new AppException("That time zone is not valid", HttpStatus.BAD_REQUEST);
        }
        if (req.enabled() && !pushService.hasDevice(userId)) {
            throw new AppException("Turn on notifications on this phone first", HttpStatus.BAD_REQUEST);
        }
        ReminderSettingsEntity s = settingsRepository.findById(userId).orElseGet(() -> new ReminderSettingsEntity(userId));
        s.setEnabled(req.enabled());
        s.setReminderTime(req.time());
        s.setTimeZone(req.timeZone());
        // Changing the time lets today's reminder fire again if the new time has not passed yet.
        s.setLastSentDate(null);
        if (req.habitEnabled() != null) s.setHabitEnabled(req.habitEnabled());
        if (req.storyEnabled() != null) s.setStoryEnabled(req.storyEnabled());
        if (req.storyTime() != null && !req.storyTime().equals(s.getStoryTime())) {
            s.setStoryTime(req.storyTime());
            s.setStoryLastSent(null);
        }
        if (req.lessonEnabled() != null) s.setLessonEnabled(req.lessonEnabled());
        if (req.lessonTime() != null && !req.lessonTime().equals(s.getLessonTime())) {
            s.setLessonTime(req.lessonTime());
            s.setLessonLastSent(null);
        }
        if (req.prayerEnabled() != null) s.setPrayerEnabled(req.prayerEnabled());
        if (req.prayerCity() != null) s.setPrayerCity(req.prayerCity().isBlank() ? null : req.prayerCity().trim());
        if (req.prayerCountry() != null) s.setPrayerCountry(req.prayerCountry().isBlank() ? null : req.prayerCountry().trim());
        if (req.taskEnabled() != null) s.setTaskEnabled(req.taskEnabled());
        if (req.taskDigestTime() != null && !req.taskDigestTime().equals(s.getTaskDigestTime())) {
            s.setTaskDigestTime(req.taskDigestTime());
            s.setTaskDigestLastSent(null);
        }
        if (req.wakeTime() != null) s.setWakeTime(req.wakeTime());
        if (req.sleepTime() != null) s.setSleepTime(req.sleepTime());
        if (!LocalTime.parse(s.getWakeTime()).isBefore(LocalTime.parse(s.getSleepTime()))) {
            throw new AppException("Your wake-up time has to be before your bedtime", HttpStatus.BAD_REQUEST);
        }
        if (s.isPrayerEnabled() && (s.getPrayerCity() == null || s.getPrayerCountry() == null)) {
            throw new AppException("Add your city and country for prayer times", HttpStatus.BAD_REQUEST);
        }
        settingsRepository.save(s);
        wake();
        return get(userId);
    }

    /** Next moment worth asking the database. Until then the scheduler does nothing, so Neon can sleep. */
    private volatile Instant nextCheck = Instant.EPOCH;
    private static final Duration SAFETY_RECHECK = Duration.ofHours(6);
    private static final Duration IN_WINDOW_RECHECK = Duration.ofMinutes(15);

    /** Call when settings or devices change so the new schedule is picked up on the next tick. */
    public void wake() { nextCheck = Instant.EPOCH; }

    @Scheduled(fixedDelay = 60_000, initialDelay = 30_000)
    public void sendDueReminders() {
        if (!pushService.isEnabled()) return;
        Instant nowI = Instant.now();
        if (nowI.isBefore(nextCheck)) return;
        Instant next = nowI.plus(SAFETY_RECHECK);
        for (ReminderSettingsEntity s : settingsRepository.findByEnabledTrue()) {
            if (!pushService.hasDevice(s.getUserId())) continue;
            UserEntity user = userRepository.findById(s.getUserId()).orElse(null);
            if (user == null) continue;
            if (s.isHabitEnabled()) run("habit", s, () -> handleHabit(s, user));
            if (s.isStoryEnabled()) run("story", s, () -> handleStory(s, user));
            if (s.isLessonEnabled()) run("lesson", s, () -> handleLesson(s, user));
            if (s.isTaskEnabled()) run("task", s, () -> handleTasks(s, user));
            if (s.isPrayerEnabled()) run("prayer", s, () -> handlePrayer(s));
            run("habit reminders", s, () -> handleHabitReminders(s));
            try {
                Instant due = nextDueFor(s, nowI);
                if (due.isBefore(next)) next = due;
            } catch (Exception ex) {
                log.warn("Could not work out next reminder for user {}: {}", s.getUserId(), ex.getMessage());
                Instant soon = nowI.plus(IN_WINDOW_RECHECK);
                if (soon.isBefore(next)) next = soon;
            }
        }
        nextCheck = next;
    }

    private Instant nextDueFor(ReminderSettingsEntity s, Instant nowI) {
        ZoneId zone = ZoneId.of(s.getTimeZone());
        ZonedDateTime now = nowI.atZone(zone);
        LocalDate today = now.toLocalDate();
        Instant best = nowI.plus(SAFETY_RECHECK);
        if (s.isHabitEnabled())  best = min(best, slot(now, s.getReminderTime(), s.getLastSentDate()));
        if (s.isStoryEnabled())  best = min(best, slot(now, s.getStoryTime(), s.getStoryLastSent()));
        if (s.isLessonEnabled()) best = min(best, slot(now, s.getLessonTime(), s.getLessonLastSent()));
        if (s.isTaskEnabled())   best = min(best, slot(now, s.getTaskDigestTime(), s.getTaskDigestLastSent()));
        best = min(best, nextHabitReminder(s, now));
        if (s.isPrayerEnabled() && s.getPrayerCity() != null && s.getPrayerCountry() != null) {
            var day = prayerTimesService.forDay(s.getPrayerCity(), s.getPrayerCountry(), today);
            Set<String> sent = today.equals(s.getPrayerSentDate()) && s.getPrayerSent() != null
                    ? new HashSet<>(Arrays.asList(s.getPrayerSent().split(","))) : Set.of();
            Instant p = day.flatMap(d -> d.times().entrySet().stream()
                            .filter(e -> !sent.contains(e.getKey()) && e.getValue().isAfter(nowI))
                            .map(Map.Entry::getValue)
                            .min(Instant::compareTo))
                    .orElse(today.plusDays(1).atTime(0, 5).atZone(zone).toInstant());
            best = min(best, p);
        }
        return best;
    }

    /** Today's slot if still unsent, otherwise tomorrow's. Inside an open send window, check again in 15 minutes. */
    private Instant slot(ZonedDateTime now, String time, LocalDate lastSent) {
        LocalDate today = now.toLocalDate();
        ZonedDateTime t = today.atTime(LocalTime.parse(time)).atZone(now.getZone());
        boolean doneToday = today.equals(lastSent);
        boolean windowOver = now.isAfter(t.plusMinutes(SEND_WINDOW_MINUTES));
        if (doneToday || windowOver) return t.plusDays(1).toInstant();
        if (!now.isBefore(t)) return now.toInstant().plus(IN_WINDOW_RECHECK);
        return t.toInstant();
    }

    private static Instant min(Instant a, Instant b) { return a.isBefore(b) ? a : b; }

    private void run(String kind, ReminderSettingsEntity s, Runnable job) {
        try {
            job.run();
        } catch (Exception ex) {
            log.warn("{} notification for user {} failed: {}", kind, s.getUserId(), ex.getMessage());
        }
    }

    /** True when the clock time for today has passed, but not by more than the send window. */
    private boolean due(ZonedDateTime now, String time) {
        long past = java.time.Duration.between(now.toLocalDate().atTime(LocalTime.parse(time)), now.toLocalDateTime()).toMinutes();
        return past >= 0 && past <= SEND_WINDOW_MINUTES;
    }

    private void handleStory(ReminderSettingsEntity s, UserEntity user) {
        ZonedDateTime now = ZonedDateTime.now(ZoneId.of(s.getTimeZone()));
        LocalDate today = now.toLocalDate();
        if (today.equals(s.getStoryLastSent()) || !due(now, s.getStoryTime())) return;
        UserPrincipal principal = UserPrincipal.create(user);

        DailyChecklistResponse checklist = dailyTrackingService.getDailyChecklist(principal, today);
        boolean started = checklist.getCompletedCount() > 0
                || checklist.getHabits().stream().anyMatch(h -> h.getDoneSlots() != null && !h.getDoneSlots().isEmpty());
        // Nothing done, or the story is already made: no reason to knock.
        if (started && storyService.get(principal, today).isEmpty()) {
            String[] msg = NotificationCopy.story(NotificationCopy.firstName(user.getFullName()), checklist.getCompletedCount());
            pushService.sendToUser(s.getUserId(), msg[0], msg[1], "/", "lockin-story");
        }
        s.setStoryLastSent(today);
        settingsRepository.save(s);
    }

    private void handleTasks(ReminderSettingsEntity s, UserEntity user) {
        ZonedDateTime now = ZonedDateTime.now(ZoneId.of(s.getTimeZone()));
        LocalDate today = now.toLocalDate();
        java.util.List<TodoTaskEntity> todays = taskRepository
                .findByUserIdAndDueDateOrderByCompletedAscDisplayOrderAscCreatedAtAsc(s.getUserId(), today)
                .stream().filter(t -> !t.isCompleted()).toList();

        // 1) A push at the task's own time.
        for (TodoTaskEntity t : todays) {
            if (t.isReminded() || t.getScheduledTime() == null || t.getScheduledTime().isBlank()) continue;
            LocalTime at;
            try {
                at = LocalTime.parse(t.getScheduledTime().trim());
            } catch (Exception ex) {
                continue;
            }
            long past = java.time.Duration.between(today.atTime(at), now.toLocalDateTime()).toMinutes();
            if (past < 0 || past > 30) continue;
            String[] msg = NotificationCopy.taskTime(t.getTitle(), at.toString());
            pushService.sendToUser(s.getUserId(), msg[0], msg[1], "/", "lockin-task-" + t.getId());
            t.setReminded(true);
            taskRepository.save(t);
        }

        // 2) One morning summary of what is on for today.
        if (today.equals(s.getTaskDigestLastSent()) || !due(now, s.getTaskDigestTime())) return;
        if (!todays.isEmpty()) {
            int overdue = taskRepository
                    .findByUserIdAndCompletedFalseAndDueDateBeforeOrderByDueDateAscCreatedAtAsc(s.getUserId(), today).size();
            String names = todays.stream().limit(3).map(TodoTaskEntity::getTitle).collect(java.util.stream.Collectors.joining(", "));
            String more = todays.size() > 3 ? " and " + (todays.size() - 3) + " more" : "";
            String[] msg = NotificationCopy.taskDigest(NotificationCopy.firstName(user.getFullName()), todays.size(), names, more, overdue);
            pushService.sendToUser(s.getUserId(), msg[0], msg[1], "/", "lockin-task-digest");
        }
        s.setTaskDigestLastSent(today);
        settingsRepository.save(s);
    }

    private void handleLesson(ReminderSettingsEntity s, UserEntity user) {
        ZonedDateTime now = ZonedDateTime.now(ZoneId.of(s.getTimeZone()));
        LocalDate today = now.toLocalDate();
        if (today.equals(s.getLessonLastSent()) || !due(now, s.getLessonTime())) return;

        var lessons = learningPlanService.today(UserPrincipal.create(user)).stream()
                .filter(l -> l.lesson() != null && !l.lesson().completed())
                .toList();
        if (!lessons.isEmpty()) {
            var first = lessons.get(0);
            String[] msg = NotificationCopy.lesson(NotificationCopy.firstName(user.getFullName()), first.day(),
                    first.totalDays(), first.lesson().title(), lessons.size() - 1);
            pushService.sendToUser(s.getUserId(), msg[0], msg[1], "/", "lockin-lesson");
        }
        s.setLessonLastSent(today);
        settingsRepository.save(s);
    }

    private void handlePrayer(ReminderSettingsEntity s) {
        ZonedDateTime now = ZonedDateTime.now(ZoneId.of(s.getTimeZone()));
        LocalDate today = now.toLocalDate();
        var day = prayerTimesService.forDay(s.getPrayerCity(), s.getPrayerCountry(), today);
        if (day.isEmpty()) return;

        Set<String> sent = new LinkedHashSet<>();
        if (today.equals(s.getPrayerSentDate()) && s.getPrayerSent() != null && !s.getPrayerSent().isBlank()) {
            sent.addAll(Arrays.asList(s.getPrayerSent().split(",")));
        }
        Instant nowInstant = now.toInstant();
        boolean changed = false;
        for (var entry : day.get().times().entrySet()) {
            if (sent.contains(entry.getKey())) continue;
            long past = java.time.Duration.between(entry.getValue(), nowInstant).toMinutes();
            if (past < 0) continue;
            sent.add(entry.getKey());
            changed = true;
            // Only the prayer that just came in is worth a buzz. Older ones (after a restart) are skipped quietly.
            if (past <= 20) {
                String[] msg = NotificationCopy.prayerTime(entry.getKey());
                pushService.sendToUser(s.getUserId(), msg[0], msg[1], "/", "lockin-prayer");
            }
        }
        if (changed) {
            s.setPrayerSentDate(today);
            s.setPrayerSent(String.join(",", sent));
            settingsRepository.save(s);
        }
    }

    private static final int LAPSE_DAYS = 3;

    /** The habit that has been quiet the longest (3 days or more), as a ready-to-send message. */
    private String[] findLapse(DailyChecklistResponse checklist, String name, LocalDate today) {
        int worst = 0;
        String[] msg = null;
        for (var item : checklist.getHabits()) {
            if (item.isCompleted()) continue; // already done today, nothing to nag about
            var habit = habitRepository.findById(item.getHabitId()).orElse(null);
            if (habit == null) continue;
            LocalDate born = habit.getCreatedAt().atZone(ZoneId.of("UTC")).toLocalDate();
            LocalDate last = completionRepository.findByHabitIdOrderByCompletionDateAsc(habit.getId()).stream()
                    .map(c -> c.getCompletionDate()).reduce((x, y) -> y).orElse(null);
            for (LocalDate t : habitProgressService.tickedDates(habit)) {
                if (last == null || t.isAfter(last)) last = t;
            }
            LocalDate since = last != null ? last : born;
            int days = (int) java.time.temporal.ChronoUnit.DAYS.between(since, today);
            if (days < LAPSE_DAYS || days <= worst) continue;
            worst = days;
            boolean prayer = habit.getName().toLowerCase().matches(".*(salah|salat|prayer|pray|namaz).*");
            msg = prayer ? NotificationCopy.prayerLapse(name, days) : NotificationCopy.habitLapse(name, habit.getName(), days);
        }
        return msg;
    }

    private void handleHabit(ReminderSettingsEntity s, UserEntity user) {
        ZonedDateTime now = ZonedDateTime.now(ZoneId.of(s.getTimeZone()));
        LocalDate today = now.toLocalDate();
        if (today.equals(s.getLastSentDate())) return;

        LocalTime at = LocalTime.parse(s.getReminderTime());
        long minutesPast = java.time.Duration.between(today.atTime(at), now.toLocalDateTime()).toMinutes();
        if (minutesPast < 0 || minutesPast > SEND_WINDOW_MINUTES) return;

        DailyChecklistResponse checklist = dailyTrackingService.getDailyChecklist(UserPrincipal.create(user), today);
        int left = checklist.getEligibleCount() - checklist.getCompletedCount();

        String name = NotificationCopy.firstName(user.getFullName());
        String[] lapse = findLapse(checklist, name, today);
        if (lapse != null) {
            // A habit that has gone quiet matters more than the plain "you have habits left" line.
            pushService.sendToUser(s.getUserId(), lapse[0], lapse[1], "/");
        } else if (left > 0) {
            String[] msg = NotificationCopy.habitsLeft(name, left);
            pushService.sendToUser(s.getUserId(), msg[0], msg[1], "/");
        }
        // Sent, or nothing left to remind about: either way, once a day is enough.
        s.setLastSentDate(today);
        settingsRepository.save(s);
    }

    // ---- Reminders for single habits ----

    /** A habit reminder is sent within this many minutes of its time; later ones (after a restart) are skipped. */
    private static final int HABIT_WINDOW_MINUTES = 30;

    @org.springframework.transaction.annotation.Transactional
    public com.lockin.dto.HabitReminderDtos.HabitReminderDto setHabitReminder(UUID userId, UUID habitId, String mode, java.util.List<String> times) {
        com.lockin.entity.HabitEntity h = habitRepository.findByIdAndUserId(habitId, userId)
                .orElseThrow(() -> new AppException("Habit not found", HttpStatus.NOT_FOUND));
        if (h.getPeriod().getStatus() == com.lockin.entity.PeriodStatus.COMPLETED) {
            throw new AppException("This habit's run is finished, so it has no reminders.", HttpStatus.CONFLICT);
        }
        String m = mode == null ? HabitReminderSchedule.OFF : mode.trim().toUpperCase();
        if (!java.util.List.of(HabitReminderSchedule.OFF, HabitReminderSchedule.AUTO, HabitReminderSchedule.CUSTOM).contains(m)) {
            throw new AppException("Reminder must be off, automatic or your own times", HttpStatus.BAD_REQUEST);
        }
        ReminderSettingsEntity s = settingsRepository.findById(userId).orElseGet(() -> new ReminderSettingsEntity(userId));
        if (!HabitReminderSchedule.OFF.equals(m) && (!s.isEnabled() || !pushService.hasDevice(userId))) {
            throw new AppException("Turn on notifications in Settings first, then set habit reminders.", HttpStatus.BAD_REQUEST);
        }
        if (HabitReminderSchedule.CUSTOM.equals(m)) {
            java.util.List<String> given = times == null ? java.util.List.of() : times;
            if (given.size() > HabitReminderSchedule.MAX_TIMES) {
                throw new AppException("Up to " + HabitReminderSchedule.MAX_TIMES + " reminders a day per habit", HttpStatus.BAD_REQUEST);
            }
            for (String t : given) {
                if (t == null || !t.trim().matches("^([01]\\d|2[0-3]):[0-5]\\d$")) {
                    throw new AppException("Times must look like 07:30", HttpStatus.BAD_REQUEST);
                }
            }
            java.util.List<LocalTime> parsed = HabitReminderSchedule.parse(String.join(",", given));
            if (parsed.isEmpty()) throw new AppException("Add at least one time", HttpStatus.BAD_REQUEST);
            h.setReminderTimes(String.join(",", HabitReminderSchedule.format(parsed)));
        }
        h.setReminderMode(m);
        // The list of times may have changed, so today's "already handled" marks no longer line up.
        h.setReminderSentDate(null);
        h.setReminderSent(null);
        habitRepository.save(h);
        wake();
        return reminderDto(h, s);
    }

    private com.lockin.dto.HabitReminderDtos.HabitReminderDto reminderDto(com.lockin.entity.HabitEntity h, ReminderSettingsEntity s) {
        return new com.lockin.dto.HabitReminderDtos.HabitReminderDto(
                h.getReminderMode(),
                HabitReminderSchedule.format(HabitReminderSchedule.parse(h.getReminderTimes())),
                HabitReminderSchedule.format(HabitReminderSchedule.times(h.getReminderMode(), h.getReminderTimes(),
                        h.getTargetCount(), s.getWakeTime(), s.getSleepTime())));
    }

    private java.util.List<LocalTime> scheduleFor(com.lockin.entity.HabitEntity h, ReminderSettingsEntity s) {
        return HabitReminderSchedule.times(h.getReminderMode(), h.getReminderTimes(), h.getTargetCount(), s.getWakeTime(), s.getSleepTime());
    }

    private static Set<Integer> handledToday(com.lockin.entity.HabitEntity h, LocalDate today) {
        Set<Integer> out = new HashSet<>();
        if (!today.equals(h.getReminderSentDate()) || h.getReminderSent() == null || h.getReminderSent().isBlank()) return out;
        for (String p : h.getReminderSent().split(",")) {
            try {
                out.add(Integer.parseInt(p.trim()));
            } catch (NumberFormatException ignored) {
                // skip
            }
        }
        return out;
    }

    /** How many ticks are done today: all of them once the habit is complete. */
    private int ticksToday(com.lockin.entity.HabitEntity h, LocalDate today) {
        if (!completionRepository.findByHabitIdInAndCompletionDate(Set.of(h.getId()), today).isEmpty()) return h.getTargetCount();
        if (h.getTargetCount() <= 1) return 0;
        return habitProgressService.slotsFor(java.util.List.of(h), today).getOrDefault(h.getId(), java.util.List.of()).size();
    }

    /**
     * Each habit with reminders on gets a push at each of its times, but only when the user is behind:
     * by reminder i of n, about target * (i+1) / n ticks should be done. On track means no buzz.
     */
    private void handleHabitReminders(ReminderSettingsEntity s) {
        java.util.List<com.lockin.entity.HabitEntity> habits = habitRepository.findWithRemindersOn(s.getUserId());
        if (habits.isEmpty()) return;
        ZonedDateTime now = ZonedDateTime.now(ZoneId.of(s.getTimeZone()));
        LocalDate today = now.toLocalDate();
        for (com.lockin.entity.HabitEntity h : habits) {
            if (!dailyTrackingService.isHabitEligibleOnDate(h, today)) continue;
            java.util.List<LocalTime> times = scheduleFor(h, s);
            Set<Integer> handled = handledToday(h, today);
            boolean changed = false;
            for (int i = 0; i < times.size(); i++) {
                if (handled.contains(i)) continue;
                long past = Duration.between(today.atTime(times.get(i)), now.toLocalDateTime()).toMinutes();
                if (past < 0) continue;
                handled.add(i);
                changed = true;
                if (past > HABIT_WINDOW_MINUTES) continue; // missed while the server slept: skip quietly
                int target = Math.max(1, h.getTargetCount());
                int expected = (int) Math.ceil(target * (i + 1) / (double) times.size());
                int done = ticksToday(h, today);
                if (done >= expected) continue; // on track, stay quiet
                String[] msg = NotificationCopy.habitNudge(h.getName(), done, target);
                pushService.sendToUser(s.getUserId(), msg[0], msg[1], "/", "lockin-habit-" + h.getId());
            }
            if (changed) {
                h.setReminderSentDate(today);
                h.setReminderSent(handled.stream().sorted().map(String::valueOf).collect(java.util.stream.Collectors.joining(",")));
                habitRepository.save(h);
            }
        }
    }

    /** The next habit reminder still to go off today, or the first one tomorrow. */
    private Instant nextHabitReminder(ReminderSettingsEntity s, ZonedDateTime now) {
        Instant best = now.toInstant().plus(SAFETY_RECHECK);
        LocalDate today = now.toLocalDate();
        for (com.lockin.entity.HabitEntity h : habitRepository.findWithRemindersOn(s.getUserId())) {
            java.util.List<LocalTime> times = scheduleFor(h, s);
            Set<Integer> handled = handledToday(h, today);
            for (int i = 0; i < times.size(); i++) {
                ZonedDateTime at = today.atTime(times.get(i)).atZone(now.getZone());
                if (!handled.contains(i) && at.isAfter(now)) best = min(best, at.toInstant());
            }
            if (!times.isEmpty()) best = min(best, today.plusDays(1).atTime(times.get(0)).atZone(now.getZone()).toInstant());
        }
        return best;
    }

    public int sendTest(UUID userId) {
        String[] msg = NotificationCopy.test();
        int sent = pushService.sendToUser(userId, msg[0], msg[1], "/");
        if (sent == 0) throw new AppException("No phone received it. Turn on notifications on this phone again.", HttpStatus.BAD_REQUEST);
        return sent;
    }
}
