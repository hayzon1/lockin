-- Task notifications: a push at a task's scheduled time, plus a morning digest
-- Flyway Migration V10__add_task_notifications.sql

ALTER TABLE todo_tasks
    ADD COLUMN reminded BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE reminder_settings
    ADD COLUMN task_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN task_digest_time VARCHAR(5) NOT NULL DEFAULT '08:30',
    ADD COLUMN task_digest_last_sent DATE NULL;
