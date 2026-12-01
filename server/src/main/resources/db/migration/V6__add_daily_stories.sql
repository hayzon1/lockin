-- LOCKIN daily stories: a short AI written story of one day, per user
-- Flyway Migration V6__add_daily_stories.sql

CREATE TABLE daily_stories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    story_date DATE NOT NULL,
    headline VARCHAR(120) NOT NULL,
    body TEXT NOT NULL,
    provider VARCHAR(32) NOT NULL DEFAULT 'BUILT_IN',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_daily_stories_user_date UNIQUE (user_id, story_date)
);

CREATE INDEX idx_daily_stories_user_date ON daily_stories(user_id, story_date);
