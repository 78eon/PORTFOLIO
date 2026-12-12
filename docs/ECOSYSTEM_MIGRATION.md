# Migration 010 — optional ecosystem classifications (local proposal)

Status: additive migration prepared and tested against disposable PostgreSQL. Hosted execution requires separate operator approval. Historical SQL files (`init.sql`,001–009) are unchanged.

## Schema and contracts

`db/migration_010.sql` adds `ecosystem_ids TEXT[] NOT NULL DEFAULT '{}'` to writeups, notes and reports, plus `public_ecosystem_ids TEXT[] NOT NULL DEFAULT '{}'` to reports. No record is automatically classified. The default empty array means unclassified and has no illustration region. Tags retain their original meaning.

Maximum six IDs per field. Arrays must be one-dimensional with the ordinary lower bound, contain only unique canonical text IDs, and contain neither nulls nor unknown IDs. Entire null arrays fail NOT NULL. JSON API validation rejects strings, objects, nested arrays, nulls, duplicates, oversized selections and unknown/case-altered IDs. PATCH omission preserves the stored selection; explicit `[]` clears it.

The client-safe vocabulary lives in `lib/ecosystem/ids.js`. Legacy original identifiers `bee`, `crab`, `shrimp` and `bison` are retained permanently for Honeybee, Hermit crab, Cleaner shrimp and Wild bison. Classification version is 1. These are supplementary NEON metaphors, not ATT&CK, CWE, CVSS or a severity scale.

The immutable SQL allowlist is intentionally explicit: runtime accounts cannot alter a taxonomy table to introduce arbitrary classifications. The contract parity test compares its 24 IDs and maximum against the canonical module. Future expansion requires an additive migration replacing the function with a superset, the expanded registry/version and updated parity evidence in the same release. Never edit Migration 010 after application, remove IDs or reinterpret existing meanings. Expansion does not change existing content.

## Publication boundaries

Report working `ecosystem_ids` and `public_ecosystem_ids` are independent. Neither is copied to the other. `publicReport` exposes only the public array under the ordinary public response key `ecosystem_ids`; list/search SQL selects the public array explicitly and requires `published=true AND classification='public'`. Authenticated working preview uses the working array; public-edition preview uses the public array. Both retain existing current-session authentication and no-store behaviour. Printing renders whichever authorised edition is being displayed; public metadata never uses working classifications. No draft records are included in search or related results.

`GET /api/search?ecosystem=bee` is an optional exact canonical-ID filter. Existing filters and the 20-result page bound remain. It filters stored approved arrays, never keywords. Response shape remains `{results,has_more,offset}`; each result carries its public `ecosystem_ids` only. Unknown IDs and array-valued query inputs fail validation. The field guide may link only records returned by this published-only query.

## Rollout and compatibility

1. Review this schema, app diff, parity tests and local QA evidence. Review effective migration/runtime permissions and backup arrangements separately.
2. For any future hosted operation, obtain explicit target-scoped execution approval. Use a direct connection with verified TLS and the reviewed operator safety guards; never `db/local_roles.sql` against hosted infrastructure.
3. Run read-only migration status/checksum verification using tooling built from the exact candidate. Reconcile legacy databases without a ledger separately; table existence alone is never a baseline.
4. Apply the existing ledger-ordered migration chain. An already tracked 009 schema receives only 010. An empty supported installation applies init + 001–010: **11 entries**, not ten.
5. Execute updated `db/preflight_release.sql` after the full schema exists. It is read-only, counts invalid classifications without returning content, verifies ledger metadata and existing indexes/permissions.
6. Deploy the matching application only after Migration 010 succeeds. The new application's explicit column queries require schema010; do not deploy it against009.
7. Verify save/reopen/preview/publication/withdrawal with synthetic records before broader use. Do not classify historical material automatically.

Adding constant-default columns is metadata-efficient on supported PostgreSQL, but CHECK validation may scan existing tables and ALTER TABLE requires locks. The runner retains its advisory lock, per-file transaction, checksums, 3s lock timeout and 30s statement timeout. Test representative volume and schedule the operation appropriately; local results are not a production locking guarantee.

Failure: the runner rolls back Migration 010 and its ledger row together. If a lock/statement timeout occurs, investigate privately, retry during an approved window and do not mark the ledger manually. Do not delete content or loosen validation to make a migration pass.

Application rollback: the additive fields/defaults preserve compatibility with the previous release's explicit INSERT/UPDATE statements. Roll back the application while retaining schema010 and the arrays. The old release will not display classifications, but does not need to delete them. Its migration CLI correctly refuses a database history newer than its source; do not run the older CLI after rollback. Do not automatically drop columns/functions or reverse migration history. Forward recovery is preferred.

## Hosted operator prerequisites

The public `db:migrate` CLI is intentionally limited to verified disposable/Compose
databases. Use separately reviewed, target-confirmed operator tooling for hosted databases.
It must verify the existing ordered checksums, apply only pending migrations, and verify
all11 ledger entries for this schema. An existing tracked009 database has10entries and
receives only010. Do not initialise or automatically baseline an untracked legacy database.
Use a direct verified-TLS connection, preserve advisory locking and transactions, and review
effective runtime permissions. Never create/reset an existing runtime role as an upgrade
shortcut. No private operator package or hosted credential is distributed here.

Runtime DML grants on existing tables automatically cover the added columns when granted at table level. No new table role grants are needed. The validation function is a pure SQL public vocabulary check, uses fixed `pg_catalog` search_path and no SECURITY DEFINER. Runtime still must not own the schema, have CREATE/DDL, migration-ledger modification rights or privileged role memberships. Review effective inherited/PUBLIC permissions in the separately approved operator workflow.

## Local verification

- `scripts/evidence-tests/ecosystem-persistence.mjs`: registry/SQL parity; accepted and rejected API shapes; independent public projection; canonical search filters.
- Existing `scripts/security/migration.cjs`: representative tracked009 upgrade, existing records remaining empty, 11-entry ledger/repeat, valid empty/single/multiple selections, private/public array independence, invalid/null/duplicate/oversized/multidimensional/nonstandard-bound rejection, existing constraint regressions.
- Existing `scripts/security/operations.cjs`: fresh installation/status now expects 11 entries; failed-next-migration rollback fixture moves to011 without changing historical SQL.
- Existing `scripts/security/reports.cjs`: authenticated persistence, malformed arrays, publication projection, public/private search confidentiality and lab classifications on real disposable PostgreSQL.

The complete QA runner is the authoritative execution record; do not interpret this list as a claim that every stage ran. No hosted migrations or production-data checks were executed.

If the provider role policy revokes PUBLIC execution on functions, explicitly grant
`EXECUTE ON FUNCTION public.neon_ecosystem_ids_valid(TEXT[])` to the approved runtime
role after migration. Verify effective permission with `has_function_privilege`; do
not restore broad function grants or schema CREATE as a workaround.
