-- Performance (Supabase advisors):
-- 1. auth_rls_initplan: RLS policies that call auth.uid() / auth.jwt() /
--    auth.role() directly evaluate them once per row. Wrapped in a
--    sub-select, Postgres evaluates them once per query. Same result.
-- 2. unindexed_foreign_keys: every foreign key in public gets an index on
--    its columns, so joins and ON DELETE checks stop scanning.
-- Both loops are idempotent: a policy already wrapped deparses as
-- "( SELECT auth.uid() AS uid)" and is left as is; indexes use IF NOT EXISTS.

DO $$
DECLARE
  p record;
  rx constant text := '(?<!SELECT )auth\.(uid|jwt|role)\(\)';
  nq text; nw text; stmt text;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname, qual, with_check
      FROM pg_policies
     WHERE schemaname = 'public'
       AND (qual ~ rx OR with_check ~ rx)
  LOOP
    nq := regexp_replace(p.qual, rx, '(select auth.\1())', 'g');
    nw := regexp_replace(p.with_check, rx, '(select auth.\1())', 'g');
    stmt := format('ALTER POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
    IF nq IS NOT NULL THEN stmt := stmt || format(' USING (%s)', nq); END IF;
    IF nw IS NOT NULL THEN stmt := stmt || format(' WITH CHECK (%s)', nw); END IF;
    EXECUTE stmt;
  END LOOP;
END $$;

DO $$
DECLARE
  fk record;
  idx text;
BEGIN
  FOR fk IN
    SELECT c.conrelid::regclass AS tbl, cl.relname AS tname,
           array_agg(a.attname ORDER BY k.ord) AS cols,
           string_agg(quote_ident(a.attname), ', ' ORDER BY k.ord) AS collist
      FROM pg_constraint c
      JOIN pg_class cl ON cl.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = cl.relnamespace AND n.nspname = 'public'
      CROSS JOIN LATERAL unnest(c.conkey) WITH ORDINALITY AS k(attnum, ord)
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
     WHERE c.contype = 'f'
       AND NOT EXISTS (
         SELECT 1 FROM pg_index i
          WHERE i.indrelid = c.conrelid
            AND (i.indkey::int2[])[0:cardinality(c.conkey) - 1] @> c.conkey
            AND (i.indkey::int2[])[0:cardinality(c.conkey) - 1] <@ c.conkey)
     GROUP BY c.oid, c.conrelid, cl.relname
  LOOP
    idx := left(fk.tname || '_' || array_to_string(fk.cols, '_'), 54) || '_fk_idx';
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %s (%s)', idx, fk.tbl, fk.collist);
  END LOOP;
END $$;
