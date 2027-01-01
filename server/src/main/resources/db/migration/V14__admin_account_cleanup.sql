-- When each person last used the app, and when an inactive account is set to be deleted.
ALTER TABLE users ADD COLUMN last_active_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN deletion_scheduled_at TIMESTAMP WITH TIME ZONE;

-- Existing accounts: their latest check-in, or their sign-up date if they never checked in.
UPDATE users u
SET last_active_at = GREATEST(
    u.created_at,
    COALESCE((SELECT MAX(c.completed_at) FROM habit_completions c WHERE c.user_id = u.id), u.created_at)
);

ALTER TABLE users ALTER COLUMN last_active_at SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE users ALTER COLUMN last_active_at SET NOT NULL;

CREATE INDEX idx_users_deletion_scheduled ON users(deletion_scheduled_at) WHERE deletion_scheduled_at IS NOT NULL;

-- What admins did to accounts. The deleted person's email is kept only as a hash.
CREATE TABLE admin_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(40) NOT NULL,
    target_user_id UUID,
    target_email_hash VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_admin_audit_log_created ON admin_audit_log(created_at DESC);
