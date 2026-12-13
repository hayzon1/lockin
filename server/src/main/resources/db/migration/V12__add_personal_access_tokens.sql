-- Personal access tokens for connector/CLI access (raw token shown once, SHA-256 hash stored)
-- Flyway Migration V12__add_personal_access_tokens.sql

CREATE TABLE personal_access_tokens (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    scopes VARCHAR(100) NOT NULL DEFAULT 'read',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    last_used_at TIMESTAMP WITH TIME ZONE,
    revoked_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_personal_access_tokens_user ON personal_access_tokens(user_id);
