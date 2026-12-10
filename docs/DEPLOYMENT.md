# Deployment prerequisites

No push or deployment is authorised by this document. Build with npm ci and
npm run build (Webpack), start with npm run start or a reviewed hosting adapter.
Do not use static export for authenticated/database-backed routes.

Provision isolated staging before production: independent database/runtime and migration
roles, admin password/MFA/session secrets and media account or disabled media. Protect
preview access; an unpredictable URL is insufficient. Review Git-triggered deployments
and environment inheritance before branch publication. See ENVIRONMENT.md and MFA.md.

Require hosted CI/CodeQL, approved migration checksums/preflight/grants, verified TLS/CA,
provider pool budget, authenticated media behavior and real cache/no-store/withdrawal
checks across HTML/Next data/APIs/search/printing. Never infer hosted guarantees from
local tests. Enrol and test owner MFA/recovery before exposing administration.

Before production: approve privacy/retention/log/backup policies, verify isolated restore,
record previous deployment/source/schema/config versions and approve data preflight,
migration/configuration changes and release separately. Application rollback does not
reverse schema or deletions; choose a schema-compatible secure version or forward repair.
No automatic down migration is provided. Recheck authentication/publication after recovery.

## Source-only publication branch

vercel.json disables automatic Vercel Git deployments for the exact branch
release/neon-public-v1 using git.deploymentEnabled. Other branches retain defaults.
This is not access control and does not prevent manual/CLI/other integration deployments.
Before authorising publication, the owner must inspect every linked Vercel project,
confirm this file is loaded from the configured root, production branch differs,
preview/environment inheritance is understood and no competing automation deploys it.
The documented Git restriction is prepared locally, not verified against hosted settings.
See https://vercel.com/docs/project-configuration/git-configuration .
