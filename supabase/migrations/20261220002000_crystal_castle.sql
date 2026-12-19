-- Preserve the existing catch ledger, grants, catalog and journal.
DO $crystal_castle$
DECLARE
  roster CONSTANT text[] := ARRAY[
    '라울', '뮤즈', '청옥외뿔고래', '황수정혹등고래',
    '남옥갈고리범고래', '장미관밍크고래', '비취나선대왕고래', '자수정향유고래',
    '물안개쌍각고래', '금송곳일각고래', '불꽃쌍각범고래', '은사슴혹등고래',
    '흑월들쇠고래', '황금쌍창긴수염고래', '라일락왕관고래', '해돋이수염고래',
    '녹옥쌍검범고래', '은검부리고래', '벚꽃날개참고래', '홍옥사슴뿔고래',
    '보랏빛은창범고래', '금실흰돌고래', '숲의왕혹등고래', '초승달북극고래',
    '청금검대왕고래', '산호쌍창향유고래', '복숭아빛흰돌고래', '빙하쌍각혹등고래',
    '은나선밍크고래', '흑수정순록고래', '북극성일각고래', '황금왕관혹등고래'
  ];
  previous_catalog text;
  location_check text;
  source_sql text;
  old_news CONSTANT text := $old$'crystalTiara','crystalBrooch')$old$;
  new_news CONSTANT text := $new$'crystalTiara','crystalBrooch','raulRing','museNecklace')$new$;
  old_want CONSTANT text := '^want_(rod|reel|fusionRod|fusionReel)_[SABC]$';
  new_want CONSTANT text := '^want_(rod|reel|fusionRod|fusionReel|crystalRod|crystalReel)_[SABC]$';
BEGIN
  PERFORM pg_catalog.set_config('lock_timeout','4s',true);

  IF NOT EXISTS (SELECT FROM public.baba_catalog WHERE location='crystalCastle') THEN
    previous_catalog := rtrim(pg_get_viewdef('public.baba_catalog'::regclass, false), E'; \t\r\n');
    EXECUTE format(
      'CREATE OR REPLACE VIEW public.baba_catalog WITH (security_invoker=true) AS
       %s UNION ALL SELECT ''crystalCastle''::text, unnest(%L::text[])',
      previous_catalog, roster);
  END IF;
  IF (SELECT count(*) FROM public.baba_catalog WHERE location='crystalCastle') <> 32
     OR EXISTS (SELECT unnest(roster) EXCEPT SELECT species FROM public.baba_catalog WHERE location='crystalCastle') THEN
    RAISE EXCEPTION 'Inconsistent Crystal Castle species catalog';
  END IF;

  -- Boss treasure is committed via kingdomDrops on the existing landing receipt.
  source_sql := pg_get_functiondef('public.baba_kingdom_news()'::regprocedure);
  IF strpos(source_sql,new_news)=0 THEN
    IF cardinality(string_to_array(source_sql,old_news)) <> 2 THEN
      RAISE EXCEPTION 'Unexpected landing news filter';
    END IF;
    EXECUTE replace(source_sql,old_news,new_news);
  END IF;

  -- Allow grade-specific orders for crafted crystal equipment.
  source_sql := pg_get_functiondef('public.baba_market_request_trade(text,text,bigint,jsonb,text,uuid,uuid,text,text,bigint,bigint)'::regprocedure);
  IF strpos(source_sql,new_want)=0 THEN
    IF cardinality(string_to_array(source_sql,old_want)) <> 2 THEN
      RAISE EXCEPTION 'Unexpected market listing filter';
    END IF;
    EXECUTE replace(source_sql,old_want,new_want);
  END IF;

  -- Take the plays-table lock last. Widen the existing check without dropping
  -- any allowed locations or changing the constraints on the two batch modes.
  SELECT pg_get_expr(conbin,conrelid) INTO STRICT location_check
  FROM pg_catalog.pg_constraint
  WHERE conrelid='public.baba_game_plays_v3'::regclass
    AND conname='baba_game_plays_v3_location_check' AND contype='c';
  IF strpos(location_check,quote_literal('crystalCastle'))=0 THEN
    EXECUTE format(
      'ALTER TABLE public.baba_game_plays_v3
       DROP CONSTRAINT baba_game_plays_v3_location_check,
       ADD CONSTRAINT baba_game_plays_v3_location_check CHECK ((%s) OR location=''crystalCastle'')',
      location_check);
  END IF;
END;
$crystal_castle$;
