# Operations

Use restricted runtime database permissions and independent migration credentials.
Pool bounds are in lib/databaseConfig.js; multiply per-process limits by hosting instances
and verify provider pooler compatibility. Production TLS must verify certificates;
never override verification to solve connectivity. Provider/log access and retention
need operator configuration. Application logs are best-effort, not immutable audit records.

Maintenance defaults to dry-run. CONTACT_RETENTION_ENABLED defaults false; duration
90days is configurable. Contact deletion requires explicit enablement plus --apply,
independent approval and bounded batch review. Expired sessions/rate windows and old
TOTP proofs can be cleaned; active records and spent recovery proofs are preserved.
CLIs accept only supported disposable targets; remote scheduling needs reviewed tooling.

Back up PostgreSQL content, ledger and media dependencies to restricted encrypted storage;
keep configuration secrets separately. Do not commit dumps. Verify trusted pg_dump archives
and restore only into a new isolated target with pg_restore --exit-on-error and reviewed
permissions. Record source/schema checksums and validate application compatibility.
After restoration rotate session/factor/recovery configuration, expire restored sessions
and reconcile deletions before exposure; stale backups can revive old security state.
Provider PITR/media coverage, backup retention and RPO/RTO are operator decisions.
