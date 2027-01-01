-- LOCKIN quit habits: bad habits the user is breaking, kept behind a PIN.
-- Flyway Migration V10__add_quit_habits.sql
-- A quit habit counts clean days since it started or since the last slip.
-- None of this feeds daily goals, analytics, stories or reminders.

CREATE TABLE quit_vaults (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    pin_hash VARCHAR(100) NOT NULL,
    pin_changed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMP WITH TIME ZONE NULL
);

CREATE TABLE quit_habits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    why TEXT NULL,
    started_on DATE NOT NULL,
    archived_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_quit_habits_user ON quit_habits(user_id);

CREATE TABLE quit_slips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    habit_id UUID NOT NULL REFERENCES quit_habits(id) ON DELETE CASCADE,
    slipped_on DATE NOT NULL,
    note VARCHAR(280) NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_quit_slips_habit_date ON quit_slips(habit_id, slipped_on);
