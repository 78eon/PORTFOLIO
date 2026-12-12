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
release/neon-public-v1 and release/neon-public-v1-0 using git.deploymentEnabled. Other branches retain defaults.
This is not access control and does not prevent manual/CLI/other integration deployments.
Before authorising publication, the owner must inspect every linked Vercel project,
confirm this file is loaded from the configured root, production branch differs,
preview/environment inheritance is understood and no competing automation deploys it.
The documented Git restriction is prepared locally, not verified against hosted settings.
See https://vercel.com/docs/project-configuration/git-configuration .

## Manual isolated preview

1. Review source/disclosure/licensing, pass local QA, then separately approve publication.
2. Confirm the Vercel project root loads this vercel.json and the release branch is not
   the Production Branch. Review all connected integrations before any push.
3. After approved publication, wait for hosted CI and CodeQL. Locally validated workflows
   are not hosted execution evidence.
4. Upgrade only the separately approved tracked staging database using reviewed private
   operator tooling. Do not run the local-only db:migrate CLI against a hosted URL.
5. In Vercel Settings, scope independent staging variables to Preview and the exact
   release branch. Do not change Production values. Review protection coverage and test
   unauthenticated access from an independent browser before exposing administration.
6. Manually create a Preview deployment from the reviewed commit using Deployments →
   Create Deployment. Choose the release branch configuration; do not promote to Production.
7. Verify TLS, actual headers/CSP/cookies, MFA/recovery, session revocation, draft/private
   edition isolation, publication/withdrawal/no-store across HTML/data/API/search/print,
   uploads or intentional disabled-media503 behaviour, and responsive/accessibility checks.

Official dashboard procedure: https://vercel.com/changelog/manually-create-deployments-by-commit-or-branch-in-the-dashboard .
Git deployment restrictions affect automatic Git deployments, not manual deployments.
Environment scope: https://vercel.com/docs/environment-variables .

## Existing production database

An untracked legacy database is not a fresh installation. Before any production migration,
separately approve read-only schema/data inventory, schema-to-history reconciliation,
restricted backup creation and verified isolated restoration. Determine which historical
changes already exist; prepare a reviewed baseline/reconciliation and only the missing
forward changes. Never replay init/001–010 blindly or infer a baseline from table names.
Preserve all content, certifications, messages and media references. Do not modify invalid
historical values without approved remediation rules.

Record source/deployment/configuration versions and schema compatibility before release.
Application rollback retains additive010 columns; it is not a database rollback. Keep
production untouched until staging gates pass and the owner separately approves production
preflight, backups, SQL, environment changes and deployment. No production command here
authorises an action.
