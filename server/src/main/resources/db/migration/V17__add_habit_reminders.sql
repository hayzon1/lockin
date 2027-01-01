-- Reminders per habit: off, spread across the waking day, or the user's own times.
-- Waking hours live with the other reminder settings.
ALTER TABLE reminder_settings
    ADD COLUMN wake_time VARCHAR(5) NOT NULL DEFAULT '08:00',
    ADD COLUMN sleep_time VARCHAR(5) NOT NULL DEFAULT '22:00';

ALTER TABLE habits
    ADD COLUMN reminder_mode VARCHAR(10) NOT NULL DEFAULT 'OFF',
    ADD COLUMN reminder_times VARCHAR(200) NULL,      -- the user's own times, "07:00,13:00"
    ADD COLUMN reminder_sent_date DATE NULL,          -- the day reminder_sent belongs to
    ADD COLUMN reminder_sent VARCHAR(100) NULL;       -- reminder numbers already handled that day, "0,1"

CREATE INDEX idx_habits_reminder_on ON habits(user_id) WHERE reminder_mode <> 'OFF';
