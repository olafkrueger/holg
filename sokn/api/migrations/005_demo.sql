-- Demo calendars: a circle with demo_expires_at set is a throwaway demo and is deleted after that time.
-- Real circles keep NULL. Demo people are users with provider 'demo'.
ALTER TABLE circles ADD COLUMN demo_expires_at INTEGER;
CREATE INDEX circles_demo_expiry ON circles(demo_expires_at) WHERE demo_expires_at IS NOT NULL;
