package com.lockin.service;

import java.util.concurrent.ThreadLocalRandom;

/**
 * The words used in push notifications. Casual and friendly, with some Nigerian pidgin mixed in.
 * Each message has a few versions so people do not see the same line every day.
 * Every method returns {title, body}.
 */
final class NotificationCopy {

    private NotificationCopy() {}

    private static String pick(String... options) {
        return options[ThreadLocalRandom.current().nextInt(options.length)];
    }

    private static String[] pair(String title, String body) {
        return new String[]{title, body};
    }

    private static String plural(int n, String one, String many) {
        return n + " " + (n == 1 ? one : many);
    }

    /** First name, or a friendly fallback. */
    static String firstName(String fullName) {
        if (fullName == null || fullName.isBlank()) return "boss";
        return fullName.trim().split("\\s+")[0];
    }

    /** A reminder for one habit. For habits done several times a day it says how far along you are. */
    static String[] habitNudge(String habit, int done, int target) {
        if (target <= 1) {
            return switch (ThreadLocalRandom.current().nextInt(3)) {
                case 0 -> pair(habit, "Time for " + habit + ". Two minutes, then tick it.");
                case 1 -> pair(habit, "Small reminder: " + habit + " is waiting for you.");
                default -> pair(habit, "E don reach time for " + habit + ". Lock it in.");
            };
        }
        String sofar = done + " of " + target + " so far.";
        return switch (ThreadLocalRandom.current().nextInt(3)) {
            case 0 -> pair(habit, sofar + " Time for the next one.");
            case 1 -> pair(habit, sofar + " Go again, then tick it.");
            default -> pair(habit, sofar + " No let am slip, do the next one now.");
        };
    }

    static String[] habitsLeft(String name, int left) {
        String n = plural(left, "habit", "habits");
        return switch (ThreadLocalRandom.current().nextInt(4)) {
            case 0 -> pair("Wassup " + name, "You never finish " + n + " today o. E go take 2 minutes, just do am.");
            case 1 -> pair("Ehen " + name, n + " still dey wait for you today. Make we finish am small small.");
            case 2 -> pair("Hey " + name, "Just checking in. " + n + " left for today, you got this.");
            default -> pair("Streak dey call you", name + ", " + n + " left. Don't let today slip, abeg.");
        };
    }

    /** For a habit nobody has touched for a few days. */
    static String[] habitLapse(String name, String habit, int days) {
        return switch (ThreadLocalRandom.current().nextInt(3)) {
            case 0 -> pair("Awfar " + name, "You never do \"" + habit + "\" for " + days + " days now o. Wetin happen? Come back small today.");
            case 1 -> pair("Long time " + name, "\"" + habit + "\" don miss you for " + days + " days. One small tick today, e go restart the engine.");
            default -> pair("Wassup " + name, "\"" + habit + "\" has been quiet for " + days + " days. No pressure, just one tick today?");
        };
    }

    /** For a prayer habit that has gone quiet. */
    static String[] prayerLapse(String name, int days) {
        return switch (ThreadLocalRandom.current().nextInt(3)) {
            case 0 -> pair(name + ", wetin dey happen?", "You don stop to dey pray for " + days + " days now o. Make we get back on am today, abeg.");
            case 1 -> pair("Ehen " + name, "Your prayers don quiet for " + days + " days. Nothing do, just start with the next one.");
            default -> pair("Hey " + name, "I never see your prayers for " + days + " days. Everything ok? Pick up with the next prayer, no wahala.");
        };
    }

    static String[] story(String name, int done) {
        String n = done > 0 ? plural(done, "habit", "habits") : null;
        return switch (ThreadLocalRandom.current().nextInt(3)) {
            case 0 -> pair("How your day go?", n != null
                    ? name + ", you do " + n + " today. Make we turn am to story."
                    : name + ", you move today small. Make we turn am to story.");
            case 1 -> pair("Tell me your day", "E don reach evening. Wetin you do today? Your story card dey ready.");
            default -> pair("Day done?", "Come make we write today's story. You get something to show o.");
        };
    }

    static String[] lesson(String name, int day, int total, String title, int more) {
        String extra = more > 0 ? " (plus " + more + " more)" : "";
        return switch (ThreadLocalRandom.current().nextInt(3)) {
            case 0 -> pair("Class don start", name + ", day " + day + " of " + total + ": " + title + extra + ". Small small, e go finish.");
            case 1 -> pair("Wassup " + name, "Today's lesson is ready. Day " + day + "/" + total + ": " + title + extra + ".");
            default -> pair("Lesson time", "Day " + day + " of " + total + " dey wait: " + title + extra + ". Let's go.");
        };
    }

    static String[] prayerTime(String prayer) {
        return switch (ThreadLocalRandom.current().nextInt(3)) {
            case 0 -> pair(prayer + " time", "It's time for " + prayer + ". Go and pray, then come tick am.");
            case 1 -> pair("Ehen, " + prayer, prayer + " don enter. Make we go pray.");
            default -> pair("Time for " + prayer, "Pause small, " + prayer + " is in. Tap to tick it off after.");
        };
    }

    static String[] taskTime(String title, String at) {
        return switch (ThreadLocalRandom.current().nextInt(3)) {
            case 0 -> pair("E don reach time o", "\"" + title + "\" was set for " + at + ". Na now.");
            case 1 -> pair("Task time", "Hey, \"" + title + "\" (" + at + ") is up. You ready?");
            default -> pair("Oya now", "\"" + title + "\" dey wait for you. Set for " + at + ".");
        };
    }

    static String[] taskDigest(String name, int count, String names, String more, int overdue) {
        String od = overdue > 0 ? " Plus " + overdue + " wey don pass date." : "";
        return switch (ThreadLocalRandom.current().nextInt(3)) {
            case 0 -> pair("Wassup " + name, "You get " + plural(count, "task", "tasks") + " today: " + names + more + "." + od);
            case 1 -> pair("Morning " + name, "Today's list: " + names + more + "." + od + " Make we move.");
            default -> pair("Today's gist", plural(count, "task", "tasks") + " on the table: " + names + more + "." + od);
        };
    }

    static String[] test() {
        return pair("Notifications are on", "This is how I go dey reach you. Casual, no wahala.");
    }
}
