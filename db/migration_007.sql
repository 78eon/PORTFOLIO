-- Additive lifecycle indexes; no row rewrites or deletions.
BEGIN;
CREATE INDEX IF NOT EXISTS contacts_retention_idx ON contacts(created_at, id);
CREATE INDEX IF NOT EXISTS rate_limits_expiry_idx ON rate_limits(reset_at);
CREATE INDEX IF NOT EXISTS admin_sessions_idle_idx ON admin_sessions(last_seen_at);
COMMIT;
