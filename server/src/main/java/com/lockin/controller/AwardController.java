package com.lockin.controller;

import com.lockin.dto.ApiResponse;
import com.lockin.dto.AwardDtos.MarkSeenRequest;
import com.lockin.dto.AwardDtos.RunAwardsDto;
import com.lockin.security.UserPrincipal;
import com.lockin.service.AwardService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/awards")
public class AwardController {

    private final AwardService awardService;

    public AwardController(AwardService awardService) {
        this.awardService = awardService;
    }

    /** Every habit run, newest first, with its full days and the awards earned. */
    @GetMapping
    public ResponseEntity<ApiResponse<List<RunAwardsDto>>> list(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(awardService.list(principal)));
    }

    @PostMapping("/seen")
    public ResponseEntity<ApiResponse<Void>> markSeen(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody MarkSeenRequest body
    ) {
        awardService.markSeen(principal, body.periodId(), body.days());
        return ResponseEntity.ok(ApiResponse.success(null, "Seen"));
    }
}
