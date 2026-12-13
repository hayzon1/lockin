package com.lockin.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class TokenResponse {
    private UUID id;
    private String name;
    private List<String> scopes;
    private Instant createdAt;
    private Instant lastUsedAt;
    private boolean revoked;
    /** Raw token, present only in the create response. Store it immediately; it cannot be shown again. */
    private String token;

    public TokenResponse() {}

    public TokenResponse(UUID id, String name, List<String> scopes, Instant createdAt,
                         Instant lastUsedAt, boolean revoked, String token) {
        this.id = id;
        this.name = name;
        this.scopes = scopes;
        this.createdAt = createdAt;
        this.lastUsedAt = lastUsedAt;
        this.revoked = revoked;
        this.token = token;
    }

    public UUID getId() { return id; }
    public String getName() { return name; }
    public List<String> getScopes() { return scopes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getLastUsedAt() { return lastUsedAt; }
    public boolean isRevoked() { return revoked; }
    public String getToken() { return token; }
}
