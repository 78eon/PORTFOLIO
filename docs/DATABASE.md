# Database setup and migrations

Use a disposable local database. Docker Compose provisions neon_dev and a restricted
runtime role using db/local_roles.sql; these fixed local credentials are not hosting secrets.
For QA use the runner in TESTING.md, which creates its own PostgreSQL cluster and TLS CA.

The supported schema is init.sql plus migration_001.sql through migration_010.sql for the ECOSYSTEM candidate (11 ledger entries). Migration 010 requires separate hosted execution approval; see [ECOSYSTEM migration proposal](ECOSYSTEM_MIGRATION.md).
The migration runner records eleven SHA256 ledger entries, enforces ordering/advisory lock,
verifies applied checksums and commits each file with its ledger record. Do not edit applied
history. The source init defaults are historical; apply the full sequence before use.

`npm run db:status` / `npm run db:migrate` accept only verified owned QA or explicitly
marked disposable Compose targets. Remote migrations require separately reviewed operator
tooling and approval; never disable guards. Runtime needs DML on application tables,
including reports and admin_mfa_uses, no superuser/schema DDL/ledger writes.

Before a separately approved existing-data rollout, run db/preflight_006.sql and, after
schema010 exists, db/preflight_release.sql using private read-only credentials. Counts and
schema metadata are not full content validation. Audit ledger as a separate authorised
role; runtime ledger access is intentionally unnecessary. Compare source checksums.
NOT VALID checks still constrain new/updated rows; review incompatibilities and approve
repairs before validation. Never silently truncate scores/change dates/delete records.
Ordinary DDL/index creation can block writes; review timeouts/table size/maintenance window.
