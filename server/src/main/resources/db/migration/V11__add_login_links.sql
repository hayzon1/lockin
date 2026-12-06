-- One-time sign-in links sent by email
-- Flyway Migration V11__add_login_links.sql

CREATE TABLE login_link_tokens (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_login_link_tokens_user ON login_link_tokens(user_id);
