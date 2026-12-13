package com.lockin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "personal_access_tokens")
public class PersonalAccessTokenEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;

    @Column(nullable = false)
    private String name;

    /** SHA-256 hex of the raw token. The raw token is shown once at creation and never stored. */
    @Column(name = "token_hash", nullable = false, unique = true)
    private String tokenHash;

    /** Comma-separated scopes, e.g. "read,checkin". */
    @Column(nullable = false)
    private String scopes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "last_used_at")
    private Instant lastUsedAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    public PersonalAccessTokenEntity() {}

    public PersonalAccessTokenEntity(UserEntity user, String name, String tokenHash, List<String> scopes) {
        this.user = user;
        this.name = name;
        this.tokenHash = tokenHash;
        this.scopes = String.join(",", scopes);
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = Instant.now();
    }

    public boolean isRevoked() { return revokedAt != null; }

    public List<String> getScopeList() {
        return scopes == null || scopes.isBlank() ? List.of() : Arrays.asList(scopes.split(","));
    }

    public UUID getId() { return id; }
    public UserEntity getUser() { return user; }
    public String getName() { return name; }
    public String getTokenHash() { return tokenHash; }
    public String getScopes() { return scopes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getLastUsedAt() { return lastUsedAt; }
    public void setLastUsedAt(Instant lastUsedAt) { this.lastUsedAt = lastUsedAt; }
    public Instant getRevokedAt() { return revokedAt; }
    public void setRevokedAt(Instant revokedAt) { this.revokedAt = revokedAt; }
}
