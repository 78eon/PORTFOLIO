# Release environment matrix

Actual variables inspected in source and `.env.example`; never store real values here.
There is no application `APP_ORIGIN`, `MIGRATION_DATABASE_URL`, upload-preset or
`NEXT_PUBLIC_` secret configuration. Do not invent these in deployment settings.

| Variable | Local development | Owned QA / GitHub Actions | Isolated preview | Production |
| --- | --- | --- | --- | --- |
| DATABASE_URL | Disposable Compose runtime | Generated loopback descriptor; synthetic role | Dedicated staging runtime role, verified TLS | Production runtime role, verified TLS |
| ADMIN_PASSWORD_HASH | Locally generated scrypt | Replaced by deterministic fixture | Independent owner-generated hash | Independent production hash |
| SESSION_SECRET | Independent random secret | Replaced by fixture | Independent random secret | Independent production secret |
| ADMIN_PATH | Optional; default admin | qa-admin fixture | Reviewed routing preference | Reviewed routing preference |
| ADMIN_MFA_REQUIRED | false allowed only for development | Runner switches false/true for separate flows | **true** | **true** |
| ADMIN_TOTP_SECRET | Optional test enrollment | Public synthetic seed only | Independent owner enrollment | Independent production enrollment |
| ADMIN_RECOVERY_CODE_HASHES | Optional test hashes | Synthetic hashes only | Up to ten unique SHA256 hashes; originals offline | Separate protected hashes; originals offline |
| CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET | Optional dedicated account | Cleared; provider mocked | Dedicated approved staging account or media disabled | Approved provider configuration only |
| CONTACT_RETENTION_ENABLED | false | false except bounded fixture tests | false pending explicit enablement | false pending explicit production deletion approval |
| CONTACT_RETENTION_DAYS | 90 proposed | 90 fixture default | Approved duration; default90 | Approved duration; default90 |
| NODE_ENV | development | production server; test harness manages connections | production | production |
| NODE_EXTRA_CA_CERTS | Only if local trusted CA needed | Owned generated CA for verified app TLS | Reviewed provider CA file if platform supports provisioning | Reviewed provider CA file if needed |
| VERCEL | Do not spoof | Runner sets0 | Platform-managed ingress indicator | Platform-managed ingress indicator |
| DEVELOPMENT_DATABASE | 1 only for disposable neon_dev setup | Not required | **Absent** | **Absent** |

Migration commands consume `DATABASE_URL` in a **separate operator process** with
migration credentials, never by changing runtime credentials. Existing CLI accepts
only verified disposable/Compose targets. A remote operator adapter requires separate
approval and target identity verification; do not disable guards or deploy QA preloads.

QA-only variables include QA_ENV_FILE, QA_DISPOSABLE, QA_STATE_DIR, QA_BASE_URL,
QA_PG_BIN, QA_MFA, QA_VISUAL_PHASE and capture/output overrides documented in
TESTING.md. They are generated/validated by scripts/qa/run.cjs; never configure them
or NODE_OPTIONS test preloads in a deployed application. GITLEAKS_BIN is an optional
local scanner override. GitHub jobs need no repository/production secrets.

Origin validation compares the request Origin to the received host and verified socket
protocol (Vercel-owned forwarded protocol when VERCEL=1). It does not consume an
origin environment variable. Canonical/metadata host behavior needs staging review.
ADMIN_PATH is intentionally available to navigation; it is not a credential.

Generate a password hash using `node scripts/security/hash-password.mjs` with secret
stdin, and a session secret in a trusted unrecorded terminal (`openssl rand -hex 32`).
Never run actual enrollment/generation through chat, CI or captured QA output.
Follow security/MFA.md for trusted TOTP enrollment/recovery. Escape literal dollar
signs in dotenv password hashes as documented in .env.example. Provision build and
runtime consistently; production builds must use `npm run build` (Webpack).

Rotate compromised password/session/factor credentials as a reviewed complete set,
redeploy, verify old sessions reject and test recovery. Factor resets must replace
both seed and recovery code set. Database/provider credential rotation needs provider
approval, connection-drain planning and revocation of old credentials. No real
secrets were read, generated, rotated or configured for this source release. Server import/bundle
tests check secret markers; they complement, not replace, deployment secret review.

## Signed storage and media-disabled staging

Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET only for a
dedicated approved environment. The server signs uploads with SHA256, authenticated
delivery, unique public IDs and overwrite=false. Signatures are provider-limited to about
five minutes; uploaded bytes/metadata/checksums are independently verified before use.
Images support png/jpg/jpeg/webp; controlled evidence types additionally include txt/log/
json/pdf. Existing application quotas and decoding limits remain authoritative.

Owner/provider checks: signed-only uploads, authenticated original delivery, permitted
formats/sizes/transformations, overwrite restrictions, key permissions, storage quotas,
deletions/orphans and public-copy behaviour. Public copies are an explicit reviewed
publication action; publication withdrawal cannot recall downloaded copies. No unsigned
upload preset variable is supported. Live provider verification is a separate gate.

Supported disabled mode: leave all three Cloudinary variables unset or empty. Provider
upload/signing returns controlled503; the retired base64 endpoint returns410. Self-hosted
ecosystem SVGs and content without uploaded evidence continue to work. Existing public
media URLs are not revoked by removing credentials. Do not expose production Cloudinary
credentials to staging or CI, or claim confidential client-file support from local tests.

Existing staging credentials must be preserved during application rollout. Dashboard
values for scrypt hashes contain literal dollar signs; dotenv escaping is only for dotenv
files. Do not paste a development QA password, factor seed or session fixture into Vercel.
No DATABASE_URL with migration privileges belongs in application settings.
