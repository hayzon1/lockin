package com.lockin.dto;

import java.time.LocalDate;
import java.util.List;

public record DailyStoryDto(
        LocalDate date,
        String headline,
        String body,
        String provider,
        int habitsDone,
        int habitsTotal,
        int tasksDone,
        int tasksTotal,
        List<String> doneItems
) {}
