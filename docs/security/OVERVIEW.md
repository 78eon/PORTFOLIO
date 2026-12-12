# Security boundaries and supported use

Public visitors read only published data through explicit projections. Administrators use
server-validated sessions, origin checks, bounded schemas and scoped rate limits. Reports
have distinct private working/public edition records within one atomic model. Database
unavailability returns controlled failures, not stale confidential content. Ecosystem field guide
is illustrative education, not live operational intelligence.

Secrets stay server-side; import/bundle tests check boundaries. Markdown is sanitised,
URLs constrained and uploads decoded/limited. Provider ACLs, hosting caches/old deployments,
TLS/pool settings, backups, log retention and actual MFA enrollment require deployment review.
Inline-style CSP compatibility and image-source policy must be reviewed for hosted content;
report-only policies are not enforcement. No confidential client-storage certification,
formal ASVS/WCAG certification or vulnerability-free claim is made.
