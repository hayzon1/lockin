-- LOCKIN ranks are worked out from check-ins. This only remembers the highest rank
-- whose rank-up show the user has seen, so it plays once per rank on any device.
ALTER TABLE users ADD COLUMN rank_seen INTEGER NOT NULL DEFAULT 0;
