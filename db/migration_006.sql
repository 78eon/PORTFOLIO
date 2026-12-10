-- New writes are protected immediately. Historical rows are never rewritten.
-- NOT VALID deliberately permits installing over legacy rows; run the documented
-- preflight and VALIDATE CONSTRAINT separately after reviewing existing data.
BEGIN;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='writeups_cvss_range' AND conrelid='writeups'::regclass) THEN
    ALTER TABLE writeups ADD CONSTRAINT writeups_cvss_range
      CHECK (cvss_score IS NULL OR cvss_score BETWEEN 0 AND 10) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='certifications_date_order' AND conrelid='certifications'::regclass) THEN
    ALTER TABLE certifications ADD CONSTRAINT certifications_date_order
      CHECK (expiry_date IS NULL OR expiry_date >= issue_date) NOT VALID;
  END IF;
END $$;
COMMIT;
