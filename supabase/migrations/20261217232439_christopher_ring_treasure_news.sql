-- Keep both existing news triggers and their per-play deduplication intact.
DO $christopher$
DECLARE
  proc regprocedure;
  source_sql text;
  anchor constant text := $items$'cursedRod','cursedReel','cursedRing'$items$;
BEGIN
  FOREACH proc IN ARRAY ARRAY['public.baba_kingdom_news()'::regprocedure,
                              'public.baba_dark_treasure_news()'::regprocedure]
  LOOP
    source_sql := pg_catalog.pg_get_functiondef(proc);
    IF strpos(source_sql, quote_literal('christopherRing')) > 0 THEN CONTINUE; END IF;
    IF array_length(string_to_array(source_sql,anchor),1) IS DISTINCT FROM 2 THEN
      RAISE EXCEPTION 'Unexpected treasure list in %', proc;
    END IF;
    EXECUTE replace(source_sql,anchor,anchor||','||quote_literal('christopherRing'));
  END LOOP;
END;
$christopher$;
