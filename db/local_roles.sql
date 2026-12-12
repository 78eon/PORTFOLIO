-- DISPOSABLE COMPOSE ONLY. Fixed development password, never production.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE ROLE neon_dev_runtime LOGIN PASSWORD 'development-only-runtime';
GRANT CONNECT ON DATABASE neon_dev TO neon_dev_runtime;
GRANT USAGE ON SCHEMA public TO neon_dev_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON writeups, notes, tags, certifications,
  contacts, admin_sessions, rate_limits, evidence_assets, reports, admin_mfa_uses TO neon_dev_runtime;
-- No schema ownership, DDL, migration history modification, CREATEDB or SUPERUSER.
