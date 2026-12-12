# NEON ECOSYSTEM developer guide

The 24 animals are optional NEON educational metaphors, not MITRE ATT&CK, CWE,
CVSS, severity, evidence or an exhaustive security taxonomy. The three retained examples
(phishing, access control, network boundaries) illustrate relationships without asserting
real incidents or an exclusive mapping.

## Registry and rendering

`lib/ecosystem/ids.js` owns permanent canonical IDs, classification version 1 and the
six-selection maximum. `registry.js` supplies names, groups, natural behaviour, metaphor,
scenario, guidance, concepts and trusted asset paths. Keep it client-safe: no database,
credentials, private content or runtime inference. Preserve legacy IDs `bee`, `crab`,
`shrimp` and `bison` even when their displayed animal names differ.

`/ecosystem` is the field guide; `/ecosystem/[id]` statically generates 24 permalinks
with `fallback:false`. `Specimen` returns null for unknown IDs. `EcosystemMarks` omits
empty or wholly unknown selections. Label informative artwork; decorative artwork has
empty alt text alongside visible context. Avoid runtime injection of user-provided SVG.

Full SVGs live at `public/ecosystem/*.svg`: 12 owner originals are preserved byte-for-byte,
with 12 new illustrations. `compact/` and `monochrome/` contain derived variants for all
24. `provenance.json` records full-asset hashes, origins, derivatives and asset versions.
Keep artwork provenance distinct from the numeric classification contract version.

## Persistence and publication

Selection is explicit in Studio, never inferred from titles, tags or keywords. Arrays
default to `[]`; up to six unique known canonical strings are accepted. PATCH omission
preserves a selection and `[]` clears it. Unknown/null/duplicate/nested/oversized values
are rejected rather than silently repaired.

Reports have independent working `ecosystem_ids` and `public_ecosystem_ids`. Public
projection exposes only the latter as `ecosystem_ids`; neither selection copies to the
other. Authenticated previews display the selected edition's classifications and retain
session/no-store controls. Printing follows that authorised edition.

Related links come only from `/api/search?ecosystem=<canonical-id>`, using stored public
classifications and existing publication restrictions. Empty/unavailable results do not
invent related work or fall back to keyword matching. Static educational routes carry no
private record data.

## Extending the vocabulary

Preserve ID meaning and existing asset provenance. Update the registry, trusted assets,
provenance, validation and contract tests together. An applied SQL allowlist requires a
new additive migration with a superset and matching classification version; never edit
applied history or classify existing records automatically. See
[Migration 010](ECOSYSTEM_MIGRATION.md) for schema contracts, rollback and rollout limits.
Migration 010 remains a local proposal tested only against disposable infrastructure;
hosted execution has no approval. Historical migrations 001–009 and the preserved release
and operator checkpoints remain unchanged. Run the matching candidate QA before release;
this guide does not assert a completed full run.

## Verification and publication

Use the portable testing commands in [TESTING](TESTING.md). Tests cover registry/SQL parity,
trusted SVGs, optional rendering, persistence, independent report editions and published-only
search. Generated screenshots, PDFs, logs and owned database state stay in ignored `.qa/`;
never publish those as source inputs. Local QA does not establish hosted guarantees or formal
accessibility conformance. Actual browser-UI zoom and screen-reader acceptance remain manual.

The interactive knowledge graph is not included in this release. `/lab` redirects to the
field guide. Cyber news and news classification are deferred and are not implemented.
No animal is automatically attached to a record or news item.

Artwork provenance remains in `public/ecosystem/provenance.json`. Publication of all24
illustrations has been approved by the owner; no software or artwork licence is granted by
this source release. See [distribution notice](../LICENSING.md).
