package com.lockin.controller;

import com.lockin.dto.*;
import com.lockin.security.UserPrincipal;
import com.lockin.service.PushNotificationService;
import com.lockin.service.ReminderService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/push")
public class PushController {

    private final PushNotificationService pushService;
    private final ReminderService reminderService;

    public PushController(PushNotificationService pushService, ReminderService reminderService) {
        this.pushService = pushService;
        this.reminderService = reminderService;
    }

    @GetMapping("/config")
    public ResponseEntity<ApiResponse<PushConfigDto>> config() {
        return ResponseEntity.ok(ApiResponse.success(pushService.config()));
    }

    @PostMapping("/subscriptions")
    public ResponseEntity<ApiResponse<Void>> subscribe(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody PushSubscribeRequest request,
            HttpServletRequest http
    ) {
        pushService.subscribe(principal.getId(), request, http.getHeader("User-Agent"));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(null, "Notifications are on for this phone"));
    }

    @DeleteMapping("/subscriptions")
    public ResponseEntity<ApiResponse<Void>> unsubscribe(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody PushEndpointRequest request
    ) {
        pushService.unsubscribe(principal.getId(), request.endpoint());
        return ResponseEntity.ok(ApiResponse.success(null, "Notifications are off for this phone"));
    }

    @GetMapping("/reminder")
    public ResponseEntity<ApiResponse<ReminderSettingsDto>> getReminder(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(reminderService.get(principal.getId())));
    }

    @PutMapping("/reminder")
    public ResponseEntity<ApiResponse<ReminderSettingsDto>> saveReminder(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ReminderSettingsRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(reminderService.save(principal.getId(), request), "Reminder saved"));
    }

    /** Reminders for one habit: off, spread across the waking day, or the user's own times. */
    @PutMapping("/habits/{habitId}/reminder")
    public ResponseEntity<ApiResponse<HabitReminderDtos.HabitReminderDto>> setHabitReminder(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable java.util.UUID habitId,
            @RequestBody HabitReminderDtos.HabitReminderRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                reminderService.setHabitReminder(principal.getId(), habitId, request.mode(), request.times()), "Reminder saved"));
    }

    @PostMapping("/test")
    public ResponseEntity<ApiResponse<Integer>> test(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(reminderService.sendTest(principal.getId()), "Test sent"));
    }
}
