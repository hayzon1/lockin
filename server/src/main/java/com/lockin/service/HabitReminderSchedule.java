package com.lockin.service;

import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Works out when a habit's reminders go off.
 * AUTO spreads one reminder per tick evenly from wake time to sleep time
 * (one tick: the middle of the day). CUSTOM uses the user's own times, sorted.
 */
public final class HabitReminderSchedule {

    public static final String OFF = "OFF";
    public static final String AUTO = "AUTO";
    public static final String CUSTOM = "CUSTOM";
    public static final int MAX_TIMES = 12;

    private HabitReminderSchedule() {}

    public static List<LocalTime> times(String mode, String customCsv, int ticks, String wake, String sleep) {
        if (AUTO.equals(mode)) return spread(Math.max(1, Math.min(ticks, MAX_TIMES)), LocalTime.parse(wake), LocalTime.parse(sleep));
        if (CUSTOM.equals(mode)) return parse(customCsv);
        return List.of();
    }

    static List<LocalTime> spread(int n, LocalTime wake, LocalTime sleep) {
        int from = wake.toSecondOfDay() / 60;
        int to = sleep.toSecondOfDay() / 60;
        if (to <= from) to = from + 14 * 60; // bad window: fall back to a 14-hour day
        to = Math.min(to, 23 * 60 + 55);
        List<LocalTime> out = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            double at = n == 1 ? (from + to) / 2.0 : from + (to - from) * (double) i / (n - 1);
            int m = (int) Math.round(at / 5.0) * 5; // round to 5 minutes
            out.add(LocalTime.of(Math.min(m / 60, 23), m % 60));
        }
        return out;
    }

    public static List<LocalTime> parse(String csv) {
        List<LocalTime> out = new ArrayList<>();
        if (csv == null || csv.isBlank()) return out;
        for (String part : csv.split(",")) {
            try {
                LocalTime t = LocalTime.parse(part.trim());
                if (!out.contains(t)) out.add(t);
            } catch (Exception ignored) {
                // skip anything that is not a time
            }
        }
        out.sort(null);
        return out;
    }

    public static List<String> format(List<LocalTime> times) {
        return times.stream().map(t -> String.format("%02d:%02d", t.getHour(), t.getMinute())).toList();
    }
}
