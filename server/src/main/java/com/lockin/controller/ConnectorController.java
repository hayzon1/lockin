package com.lockin.controller;

import com.lockin.dto.ApiResponse;
import com.lockin.dto.ConnectorCheckinRequest;
import com.lockin.dto.ConnectorStreakResponse;
import com.lockin.dto.DailyChecklistResponse;
import com.lockin.security.UserPrincipal;
import com.lockin.service.ConnectorService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/**
 * Connector API for external tools (e.g. a Muse connector / CLI).
 * Authenticate with a personal access token: Authorization: Bearer lockin_pat_...
 * read scope: today/streak. checkin scope: checkin.
 */
@RestController
@RequestMapping("/api/v1/connector")
public class ConnectorController {

    private final ConnectorService connectorService;

    public ConnectorController(ConnectorService connectorService) {
        this.connectorService = connectorService;
    }

    @GetMapping("/today")
    @PreAuthorize("hasAuthority('SCOPE_read')")
    public ResponseEntity<ApiResponse<DailyChecklistResponse>> today(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(connectorService.today(principal)));
    }

    @GetMapping("/streak")
    @PreAuthorize("hasAuthority('SCOPE_read')")
    public ResponseEntity<ApiResponse<ConnectorStreakResponse>> streak(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(connectorService.streak(principal)));
    }

    @PostMapping("/checkin")
    @PreAuthorize("hasAuthority('SCOPE_checkin')")
    public ResponseEntity<ApiResponse<DailyChecklistResponse>> checkin(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ConnectorCheckinRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                connectorService.checkin(principal, request), "Checked in"));
    }
}
