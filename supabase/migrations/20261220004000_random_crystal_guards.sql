-- Registered guards use the family key at 10% and a suffix for every other roll.
-- Keep existing treasure news and drop validation intact.
DO $migration$
DECLARE
 src text := pg_get_functiondef('public.baba_kingdom_news()'::regprocedure);
 old_filter CONSTANT text := $old$'raulRing','museNecklace')$old$;
 new_filter CONSTANT text := $new$'raulRing','museNecklace')
    OR drops.item ~ '^(crystalTiara|raulRing|museNecklace)_([5-9]|1[1-5])$'$new$;
BEGIN
 IF strpos(src,new_filter)=0 THEN
  IF cardinality(string_to_array(src,old_filter))<>2 THEN
   RAISE EXCEPTION 'Expected the Crystal Castle news filter exactly once';
  END IF;
  EXECUTE replace(src,old_filter,new_filter);
 END IF;
END;
$migration$;
