-- Read-only count report. Does not log record values, alter data or validate constraints.
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '5s';
SET LOCAL lock_timeout = '1s';
SELECT current_setting('transaction_read_only') AS read_only;
SELECT jsonb_build_object(
  'invalid_cvss', (SELECT COUNT(*) FROM writeups WHERE cvss_score IS NOT NULL AND NOT (cvss_score BETWEEN 0 AND 10)),
  'invalid_certification_order', (SELECT COUNT(*) FROM certifications WHERE expiry_date < issue_date),
  'nonfinite_certification_dates', (SELECT COUNT(*) FROM certifications WHERE NOT isfinite(issue_date) OR (expiry_date IS NOT NULL AND NOT isfinite(expiry_date))),
  'null_publication', (SELECT COUNT(*) FROM writeups WHERE published IS NULL) + (SELECT COUNT(*) FROM notes WHERE published IS NULL),
  'nonstandard_writeup_category', (SELECT COUNT(*) FROM writeups WHERE category NOT IN ('Web','Network','Malware','Forensics','CTF','Other')),
  'nonstandard_note_category', (SELECT COUNT(*) FROM notes WHERE category NOT IN ('Networking','Tool','Algorithm','Protocol','Security','OS','Other')),
  'invalid_writeup_json_arrays', (SELECT COUNT(*) FROM writeups WHERE jsonb_typeof(refs) IS DISTINCT FROM 'array' OR jsonb_typeof(screenshots) IS DISTINCT FROM 'array' OR jsonb_typeof(evidence_ids) IS DISTINCT FROM 'array'),
  'invalid_note_json_arrays', (SELECT COUNT(*) FROM notes WHERE jsonb_typeof(refs) IS DISTINCT FROM 'array' OR jsonb_typeof(evidence_ids) IS DISTINCT FROM 'array'),
  'nonstandard_tags', (SELECT COUNT(*) FROM tags WHERE name <> btrim(name) OR length(name) NOT BETWEEN 1 AND 100 OR color !~ '^#[0-9a-fA-F]{6}$')
) AS counts;
SELECT conname, convalidated FROM pg_constraint
WHERE conname IN ('writeups_cvss_range','certifications_date_order')
AND conrelid IN ('writeups'::regclass,'certifications'::regclass)
ORDER BY conname;
COMMIT;
