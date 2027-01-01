package com.lockin.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** One thing an admin (or the cleanup job, with no admin) did to an account. */
@Entity
@Table(name = "admin_audit_log")
public class AdminAuditLogEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "admin_id")
    private UUID adminId;

    @Column(name = "action", nullable = false, length = 40)
    private String action;

    @Column(name = "target_user_id")
    private UUID targetUserId;

    @Column(name = "target_email_hash", length = 64)
    private String targetEmailHash;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected AdminAuditLogEntity() {}

    public AdminAuditLogEntity(UUID adminId, String action, UUID targetUserId, String targetEmailHash) {
        this.adminId = adminId;
        this.action = action;
        this.targetUserId = targetUserId;
        this.targetEmailHash = targetEmailHash;
    }
}
