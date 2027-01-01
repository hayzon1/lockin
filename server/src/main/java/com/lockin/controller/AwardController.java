package com.lockin.controller;

import com.lockin.dto.ApiResponse;
import com.lockin.dto.AwardDtos.MarkSeenRequest;
import com.lockin.dto.AwardDtos.RunAwardDto;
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

    /** Every habit run, newest first, with its trophy and whether it was earned. */
    @GetMapping
    public ResponseEntity<ApiResponse<List<RunAwardDto>>> list(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(awardService.list(principal)));
    }

    @PostMapping("/seen")
    public ResponseEntity<ApiResponse<Void>> markSeen(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody MarkSeenRequest body
    ) {
        awardService.markSeen(principal, body.periodId());
        return ResponseEntity.ok(ApiResponse.success(null, "Seen"));
    }
}
