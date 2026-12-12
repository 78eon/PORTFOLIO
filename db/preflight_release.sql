-- Run only after init + 001-010 exist, with separately authorised read-only access.
-- Counts/schema metadata only: no report text, contact values, credentials or DSN.
-- This complements preflight_006.sql; zero counts are not full content validation.
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '5s';
SET LOCAL lock_timeout = '1s';
SELECT current_setting('transaction_read_only') AS read_only;
SELECT jsonb_build_object(
 'blank_writeup_fields', (SELECT count(*) FROM writeups WHERE btrim(title)='' OR btrim(slug)=''),
 'blank_note_fields', (SELECT count(*) FROM notes WHERE btrim(title)='' OR btrim(slug)=''),
 'blank_report_fields', (SELECT count(*) FROM reports WHERE btrim(title)='' OR btrim(slug)=''),
 'duplicate_slugs', (SELECT count(*) FROM (SELECT slug FROM writeups GROUP BY slug HAVING count(*)>1 UNION ALL SELECT slug FROM notes GROUP BY slug HAVING count(*)>1 UNION ALL SELECT slug FROM reports GROUP BY slug HAVING count(*)>1) duplicates),
 'invalid_lab_context', (SELECT count(*) FROM writeups WHERE jsonb_typeof(lab_details) IS DISTINCT FROM 'object'),
 'invalid_report_arrays', (SELECT count(*) FROM reports WHERE jsonb_typeof(sections) IS DISTINCT FROM 'array' OR jsonb_typeof(findings) IS DISTINCT FROM 'array' OR jsonb_typeof(public_sections) IS DISTINCT FROM 'array' OR jsonb_typeof(public_findings) IS DISTINCT FROM 'array'),
 'invalid_public_reports', (SELECT count(*) FROM reports WHERE published AND (classification<>'public' OR btrim(public_title)='')),
 'invalid_ecosystem_classifications', (SELECT count(*) FROM (SELECT ecosystem_ids ids FROM writeups UNION ALL SELECT ecosystem_ids FROM notes UNION ALL SELECT ecosystem_ids FROM reports UNION ALL SELECT public_ecosystem_ids FROM reports) selections WHERE NOT neon_ecosystem_ids_valid(ids)),
 'dangling_related_labs', (SELECT count(*) FROM reports r CROSS JOIN LATERAL unnest(r.related_writeups) related(id) WHERE NOT EXISTS (SELECT 1 FROM writeups w WHERE w.id=related.id))
) AS counts;
-- Compare names/checksums privately against SHA256 of exact candidate SQL files.
SELECT name, checksum FROM schema_migrations ORDER BY name;
SELECT expected.name AS missing_index FROM (VALUES
 ('contacts_retention_idx'),('rate_limits_expiry_idx'),('admin_sessions_idle_idx'),
 ('reports_public_updated'),('admin_mfa_uses_expiry')
) expected(name) WHERE to_regclass('public.' || expected.name) IS NULL;
-- Effective privileges of the connecting role only. Repeat as runtime role.
SELECT name, has_table_privilege(name, 'SELECT') AS can_read,
 has_table_privilege(name, 'INSERT') AS can_insert,
 has_table_privilege(name, 'UPDATE') AS can_update,
 has_table_privilege(name, 'DELETE') AS can_delete
FROM unnest(ARRAY['writeups','notes','reports','certifications','tags','contacts',
 'evidence_assets','admin_sessions','admin_mfa_uses','rate_limits','schema_migrations']) name;
SELECT rolsuper, rolcreatedb, rolcreaterole FROM pg_roles WHERE rolname=current_user;
COMMIT;
