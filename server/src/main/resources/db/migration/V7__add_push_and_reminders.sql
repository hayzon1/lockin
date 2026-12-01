-- LOCKIN phone notifications: push subscriptions and daily reminder settings
-- Flyway Migration V7__add_push_and_reminders.sql

CREATE TABLE push_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh VARCHAR(255) NOT NULL,
    auth VARCHAR(255) NOT NULL,
    user_agent VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_push_subscriptions_user ON push_subscriptions(user_id);

CREATE TABLE reminder_settings (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    reminder_time VARCHAR(5) NOT NULL DEFAULT '20:00',
    time_zone VARCHAR(64) NOT NULL DEFAULT 'UTC',
    last_sent_date DATE NULL
);

CREATE INDEX idx_reminder_settings_enabled ON reminder_settings(enabled);
