-- LOCKIN habits with a daily target (for example five daily prayers)
-- Flyway Migration V8__add_habit_targets.sql
-- habit_completions keeps its meaning: one row means the habit reached its full daily target.
-- habit_progress stores the individual ticks of habits that need more than one per day.

ALTER TABLE habits ADD COLUMN target_count INTEGER NOT NULL DEFAULT 1;
ALTER TABLE habits ADD COLUMN checkpoints TEXT NULL;

CREATE TABLE habit_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    habit_id UUID NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
    progress_date DATE NOT NULL,
    slot INTEGER NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_habit_progress_slot UNIQUE (habit_id, progress_date, slot)
);

CREATE INDEX idx_habit_progress_habit_date ON habit_progress(habit_id, progress_date);
