-- Which LOCKIN Awards each person has already seen, so the award show plays once per award on any device.
-- The awards themselves are worked out from check-ins; only the "seen" mark is stored.
CREATE TABLE award_views (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    period_id UUID NOT NULL REFERENCES tracking_periods(id) ON DELETE CASCADE,
    tier INTEGER NOT NULL,
    seen_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_award_view UNIQUE (user_id, period_id, tier)
);
CREATE INDEX idx_award_views_user ON award_views(user_id);
