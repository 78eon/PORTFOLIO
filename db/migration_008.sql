-- Additive reporting model. Existing writeups remain laboratories/investigations.
CREATE TABLE reports (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug)<=100),
 title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 250),
 report_type TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','in-progress','complete')),
 classification TEXT NOT NULL DEFAULT 'private' CHECK (classification IN ('private','restricted','public')),
 sections JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(sections)='array'),
 public_title TEXT NOT NULL DEFAULT '',
 public_summary TEXT NOT NULL DEFAULT '',
 public_sections JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(public_sections)='array'),
 findings JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(findings)='array'),
 public_findings JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(public_findings)='array'),
 tags TEXT[] NOT NULL DEFAULT '{}',
 related_writeups UUID[] NOT NULL DEFAULT '{}',
 published BOOLEAN NOT NULL DEFAULT false,
 revision INTEGER NOT NULL DEFAULT 1 CHECK (revision>0),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 published_at TIMESTAMPTZ,
 CHECK (NOT published OR (classification='public' AND length(trim(public_title))>0)),
 CHECK (report_type IN ('penetration-testing','vulnerability-assessment','security-audit','iso27001-gap','grc','threat-intelligence','incident-investigation','digital-forensics','configuration-review','ai-llm-assessment','technical-assessment'))
);
CREATE INDEX reports_public_updated ON reports(updated_at DESC) WHERE published=true;

ALTER TABLE writeups ADD COLUMN lab_details JSONB NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(lab_details)='object');
