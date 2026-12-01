package com.lockin.controller;

import com.lockin.dto.ApiResponse;
import com.lockin.dto.DailyStoryDto;
import com.lockin.security.UserPrincipal;
import com.lockin.service.DailyStoryService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/stories")
public class DailyStoryController {

    private final DailyStoryService storyService;

    public DailyStoryController(DailyStoryService storyService) {
        this.storyService = storyService;
    }

    @GetMapping("/{date}")
    public ResponseEntity<ApiResponse<DailyStoryDto>> get(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(ApiResponse.success(storyService.get(principal, date).orElse(null)));
    }

    @PostMapping("/{date}")
    public ResponseEntity<ApiResponse<DailyStoryDto>> generate(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(storyService.generate(principal, date), "Story ready"));
    }
}
