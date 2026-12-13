package com.lockin.controller;

import com.lockin.dto.ApiResponse;
import com.lockin.dto.CreateTokenRequest;
import com.lockin.dto.TokenResponse;
import com.lockin.security.UserPrincipal;
import com.lockin.service.PersonalAccessTokenService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/** Personal access token management. Session/JWT auth only; tokens cannot manage tokens. */
@RestController
@RequestMapping("/api/v1/tokens")
public class TokenController {

    private final PersonalAccessTokenService tokenService;

    public TokenController(PersonalAccessTokenService tokenService) {
        this.tokenService = tokenService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<TokenResponse>> createToken(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateTokenRequest request
    ) {
        TokenResponse response = tokenService.createToken(principal, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(response, "Token created. Copy it now; it will not be shown again."));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<TokenResponse>>> listTokens(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(ApiResponse.success(tokenService.listTokens(principal)));
    }

    @DeleteMapping("/{tokenId}")
    public ResponseEntity<ApiResponse<Void>> revokeToken(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID tokenId
    ) {
        tokenService.revokeToken(principal, tokenId);
        return ResponseEntity.ok(ApiResponse.success(null, "Token revoked"));
    }
}
