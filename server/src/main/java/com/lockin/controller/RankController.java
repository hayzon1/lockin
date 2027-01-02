package com.lockin.controller;

import com.lockin.dto.ApiResponse;
import com.lockin.dto.RankDto;
import com.lockin.security.UserPrincipal;
import com.lockin.service.RankService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/rank")
public class RankController {

    private final RankService rankService;

    public RankController(RankService rankService) {
        this.rankService = rankService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<RankDto>> get(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(rankService.get(principal)));
    }

    @PostMapping("/seen")
    public ResponseEntity<ApiResponse<Void>> seen(@AuthenticationPrincipal UserPrincipal principal,
                                                  @RequestBody Map<String, Integer> body) {
        Integer rank = body.get("rank");
        rankService.markSeen(principal, rank == null ? -1 : rank);
        return ResponseEntity.ok(ApiResponse.success(null, "Seen"));
    }
}
