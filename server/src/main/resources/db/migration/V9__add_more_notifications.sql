-- More notification types: evening story, today's lesson, prayer times
-- Flyway Migration V9__add_more_notifications.sql

ALTER TABLE reminder_settings
    ADD COLUMN habit_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN story_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN story_time VARCHAR(5) NOT NULL DEFAULT '21:00',
    ADD COLUMN story_last_sent DATE NULL,
    ADD COLUMN lesson_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN lesson_time VARCHAR(5) NOT NULL DEFAULT '08:00',
    ADD COLUMN lesson_last_sent DATE NULL,
    ADD COLUMN prayer_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN prayer_city VARCHAR(80) NULL,
    ADD COLUMN prayer_country VARCHAR(80) NULL,
    ADD COLUMN prayer_sent_date DATE NULL,
    ADD COLUMN prayer_sent VARCHAR(80) NULL;
