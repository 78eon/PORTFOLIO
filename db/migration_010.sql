-- Optional NEON metaphors, never an industry severity/taxonomy replacement.
-- Existing rows remain unclassified. No content, tags or prior history is rewritten.
-- Allowlist/max must match lib/ecosystem/ids.js; the parity test blocks drift.
CREATE FUNCTION neon_ecosystem_ids_valid(ids TEXT[]) RETURNS BOOLEAN
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
SET search_path = pg_catalog
AS $$
  SELECT cardinality(ids) <= 6
    AND (cardinality(ids) = 0 OR (array_ndims(ids) = 1 AND array_lower(ids, 1) = 1))
    AND array_position(ids, NULL) IS NULL
    AND ids <@ ARRAY[
      'anglerfish','tiger','octopus','chameleon','spider','mosquito','parasitic-wasp',
      'cuckoo','crab','ant','penguin','bee','shrimp','beaver','gecko',
      'raven','bison','owl','pangolin','elephant','dolphin','meerkat','eagle','turtle'
    ]::TEXT[]
    AND cardinality(ids) = (SELECT count(DISTINCT id) FROM unnest(ids) AS item(id));
$$;

ALTER TABLE writeups ADD COLUMN ecosystem_ids TEXT[] NOT NULL DEFAULT '{}'
  CONSTRAINT writeups_ecosystem_ids_valid CHECK (neon_ecosystem_ids_valid(ecosystem_ids));
ALTER TABLE notes ADD COLUMN ecosystem_ids TEXT[] NOT NULL DEFAULT '{}'
  CONSTRAINT notes_ecosystem_ids_valid CHECK (neon_ecosystem_ids_valid(ecosystem_ids));
ALTER TABLE reports ADD COLUMN ecosystem_ids TEXT[] NOT NULL DEFAULT '{}'
  CONSTRAINT reports_ecosystem_ids_valid CHECK (neon_ecosystem_ids_valid(ecosystem_ids)),
  ADD COLUMN public_ecosystem_ids TEXT[] NOT NULL DEFAULT '{}'
  CONSTRAINT reports_public_ecosystem_ids_valid CHECK (neon_ecosystem_ids_valid(public_ecosystem_ids));
