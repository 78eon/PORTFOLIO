-- Evidence is metadata only. Existing content and image URLs are untouched.
BEGIN;
CREATE TABLE IF NOT EXISTS evidence_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  public_id TEXT NOT NULL UNIQUE,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL CHECK (bytes > 0 AND bytes <= 10485760),
  sha256 TEXT NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  resource_type TEXT NOT NULL CHECK (resource_type IN ('image','raw')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified')),
  classification TEXT NOT NULL DEFAULT 'private' CHECK (classification IN ('private','public')),
  format TEXT,
  caption TEXT NOT NULL DEFAULT '',
  public_url TEXT,
  public_asset_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS evidence_assets_created_idx ON evidence_assets(created_at DESC);
ALTER TABLE writeups ADD COLUMN IF NOT EXISTS report_markdown TEXT NOT NULL DEFAULT '';
ALTER TABLE writeups ADD COLUMN IF NOT EXISTS evidence_ids JSONB NOT NULL DEFAULT '[]';
ALTER TABLE notes ADD COLUMN IF NOT EXISTS evidence_ids JSONB NOT NULL DEFAULT '[]';
COMMIT;
