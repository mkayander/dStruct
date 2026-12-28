-- Apply with psql -X -v ON_ERROR_STOP=1 outside a transaction on existing installations.
SET lock_timeout = '5s';
CREATE INDEX CONCURRENTLY IF NOT EXISTS "PlaygroundProject_category_idx" ON public."PlaygroundProject" ("category");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "PlaygroundProject_difficulty_idx" ON public."PlaygroundProject" ("difficulty");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "PlaygroundProject_createdAt_idx" ON public."PlaygroundProject" ("createdAt");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "PlaygroundProject_title_idx" ON public."PlaygroundProject" ("title");

DO $$
DECLARE
  column_name text;
BEGIN
  FOREACH column_name IN ARRAY ARRAY['category','difficulty','createdAt','title'] LOOP
    IF NOT EXISTS (
      SELECT FROM pg_index idx
      JOIN pg_class relation ON relation.oid = idx.indexrelid
      JOIN pg_am method ON method.oid = relation.relam
      JOIN pg_attribute attr ON attr.attrelid = idx.indrelid AND attr.attnum = idx.indkey[0]
      WHERE idx.indrelid = 'public."PlaygroundProject"'::regclass
        AND relation.relname = 'PlaygroundProject_' || column_name || '_idx'
        AND attr.attname = column_name AND idx.indnatts = 1 AND idx.indisvalid
        AND idx.indisready AND idx.indpred IS NULL AND method.amname = 'btree'
    ) THEN
      RAISE EXCEPTION 'Missing or invalid browse index for %', column_name;
    END IF;
  END LOOP;
END $$;
EXPLAIN (ANALYZE, BUFFERS) SELECT id, title FROM public."PlaygroundProject"
 WHERE "isPublic" AND category = 'GRAPH' AND difficulty = 'MEDIUM'
 ORDER BY "createdAt" DESC LIMIT 20;
