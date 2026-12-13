package com.lockin.service;

import com.lockin.dto.ConnectorCheckinRequest;
import com.lockin.dto.DailyChecklistItemDto;
import com.lockin.dto.DailyChecklistResponse;
import com.lockin.entity.UserEntity;
import com.lockin.exception.AppException;
import com.lockin.repository.TrackingPeriodRepository;
import com.lockin.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ConnectorServiceTest {

    private DailyTrackingService dailyTrackingService;
    private ConnectorService service;
    private UserPrincipal principal;
    private UUID habitId;
    private LocalDate today;

    @BeforeEach
    void setUp() {
        dailyTrackingService = mock(DailyTrackingService.class);
        service = new ConnectorService(dailyTrackingService, mock(AnalyticsService.class),
                mock(TrackingPeriodRepository.class));
        UserEntity user = new UserEntity("connector@example.com", "hash");
        user.setId(UUID.randomUUID());
        principal = UserPrincipal.create(user);
        habitId = UUID.randomUUID();
        today = LocalDate.now();
    }

    private DailyChecklistResponse checklist(int target, List<Integer> doneSlots, boolean completed) {
        DailyChecklistItemDto item = new DailyChecklistItemDto(
                habitId, "Salah", null, null, 0, completed, null);
        item.setTargetCount(target);
        item.setDoneSlots(new java.util.ArrayList<>(doneSlots));
        return new DailyChecklistResponse(today, "Sunday", UUID.randomUUID(), "Run",
                List.of(item), 1, completed ? 1 : 0, null);
    }

    @Test
    void checkinTicksOnlyRemainingSlots() {
        when(dailyTrackingService.getDailyChecklist(principal, today))
                .thenReturn(checklist(5, List.of(0, 1), false));
        when(dailyTrackingService.checkHabit(eq(principal), eq(habitId), eq(today), isNull()))
                .thenReturn(checklist(5, List.of(0, 1, 2, 3, 4), true));

        service.checkin(principal, new ConnectorCheckinRequest(habitId, null, 10));

        // 3 slots remained, so exactly 3 ticks despite count=10
        verify(dailyTrackingService, times(3))
                .checkHabit(eq(principal), eq(habitId), eq(today), isNull());
    }

    @Test
    void checkinCompletedHabitIsIdempotent() {
        when(dailyTrackingService.getDailyChecklist(principal, today))
                .thenReturn(checklist(1, List.of(), true));

        service.checkin(principal, new ConnectorCheckinRequest(habitId, null, 1));

        verify(dailyTrackingService, never())
                .checkHabit(any(), any(), any(), any());
    }

    @Test
    void checkinUnknownHabitThrows() {
        when(dailyTrackingService.getDailyChecklist(principal, today))
                .thenReturn(checklist(1, List.of(), false));

        assertThrows(AppException.class, () -> service.checkin(principal,
                new ConnectorCheckinRequest(UUID.randomUUID(), null, 1)));
    }
}
