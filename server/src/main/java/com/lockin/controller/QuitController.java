package com.lockin.controller;

import com.lockin.dto.ApiResponse;
import com.lockin.dto.QuitDtos.*;
import com.lockin.security.UserPrincipal;
import com.lockin.service.QuitService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** PIN-locked quit habits. Habit endpoints need the X-Vault-Token from /unlock. */
@RestController
@RequestMapping("/api/v1/quit")
public class QuitController {

    private static final String VAULT = "X-Vault-Token";

    private final QuitService quitService;

    public QuitController(QuitService quitService) {
        this.quitService = quitService;
    }

    @GetMapping("/status")
    public ResponseEntity<ApiResponse<StatusResponse>> status(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(quitService.status(principal.getId())));
    }

    @PostMapping("/pin")
    public ResponseEntity<ApiResponse<UnlockResponse>> setPin(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody PinRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(quitService.setPin(principal.getId(), request.pin()), "PIN set"));
    }

    @PostMapping("/unlock")
    public ResponseEntity<ApiResponse<UnlockResponse>> unlock(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody PinRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(quitService.unlock(principal.getId(), request.pin())));
    }

    @PostMapping("/pin/reset")
    public ResponseEntity<ApiResponse<UnlockResponse>> resetPin(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ResetPinRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                quitService.resetPin(principal.getId(), request.password(), request.newPin()), "PIN updated"));
    }

    @GetMapping("/habits")
    public ResponseEntity<ApiResponse<List<HabitDto>>> habits(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = VAULT, required = false) String vault,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate today
    ) {
        return ResponseEntity.ok(ApiResponse.success(quitService.list(principal.getId(), vault, today)));
    }

    @PostMapping("/habits")
    public ResponseEntity<ApiResponse<HabitDto>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = VAULT, required = false) String vault,
            @Valid @RequestBody CreateHabitRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(quitService.create(principal.getId(), vault, request), "Habit added"));
    }

    @DeleteMapping("/habits/{habitId}")
    public ResponseEntity<ApiResponse<Void>> archive(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = VAULT, required = false) String vault,
            @PathVariable UUID habitId
    ) {
        quitService.archive(principal.getId(), vault, habitId);
        return ResponseEntity.ok(ApiResponse.success(null, "Habit removed"));
    }

    @PostMapping("/habits/{habitId}/slips")
    public ResponseEntity<ApiResponse<HabitDto>> slip(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = VAULT, required = false) String vault,
            @PathVariable UUID habitId,
            @Valid @RequestBody SlipRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(quitService.slip(principal.getId(), vault, habitId, request)));
    }

    @DeleteMapping("/slips/{slipId}")
    public ResponseEntity<ApiResponse<HabitDto>> deleteSlip(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = VAULT, required = false) String vault,
            @PathVariable UUID slipId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate today
    ) {
        return ResponseEntity.ok(ApiResponse.success(quitService.deleteSlip(principal.getId(), vault, slipId, today)));
    }
}
