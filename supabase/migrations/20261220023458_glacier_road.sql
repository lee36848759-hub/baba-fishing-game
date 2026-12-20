-- Extend the journal, drop ticker and catch locations in one transaction.
-- No profile rewrite, existing quota, or inventory recalculation.
DO $glacier_road$
DECLARE
  roster CONSTANT text[] := ARRAY[
    '범고래', '흰긴수염고래', '북극대구', '얼음대구',
    '태평양대구', '명태', '빨간대구', '태평양잠상어',
    '북극가오리', '알래스카가오리', '태평양청어', '북극빙어',
    '북극시스코', '곱사연어', '백연어', '은연어',
    '홍연어', '왕연어', '빙하샛비늘치', '큰눈둑중개',
    '극지둑중개', '빙하등가시치', '북방늑대고기', '베링늑대고기',
    '북극가자미', '강도다리', '그린란드넙치', '남극이빨고기',
    '남극은어', '남극별가오리', '매케인가오리', '이튼가오리',
    '드윗얼음고기', '하마투스얼음고기', '남극얼음고기', '휜턱얼음고기',
    '요나얼음고기', '민몸용고기', '에메랄드남극암치', '줄무늬남극암치',
    '뭉툭머리남극암치', '가는머리남극암치', '심해남극암치', '가시남극암치',
    '줄눈남극암치', '드브리스꼼치', '남극등가시치', '보랏빛심해대구',
    '남극민태', '능선비늘민태', '큰눈민태', '휘트슨민태'
  ];
  previous_catalog text;
  source_sql text;
  location_check text;
  old_filter CONSTANT text := $old$'raulRing','museNecklace')$old$;
  new_filter CONSTANT text := $new$'raulRing','museNecklace','orcaTooth','whaleWing')$new$;
BEGIN
  PERFORM pg_catalog.set_config('lock_timeout','4s',true);
  IF NOT EXISTS (SELECT FROM public.baba_catalog WHERE location='glacierRoad') THEN
    previous_catalog := rtrim(pg_get_viewdef('public.baba_catalog'::regclass, false), E'; \t\r\n');
    EXECUTE format(
      'CREATE OR REPLACE VIEW public.baba_catalog WITH (security_invoker=true) AS
       %s UNION ALL SELECT ''glacierRoad''::text, unnest(%L::text[])',
      previous_catalog, roster);
  END IF;
  IF (SELECT count(*) FROM public.baba_catalog WHERE location='glacierRoad') <> 52
     OR EXISTS (SELECT unnest(roster) EXCEPT SELECT species FROM public.baba_catalog WHERE location='glacierRoad') THEN
    RAISE EXCEPTION 'Inconsistent Glacier Road catalog';
  END IF;

  -- Materials are not treasure. The existing trigger still processes only
  -- committed landing receipts and also retains the crystal guard variants.
  source_sql := pg_get_functiondef('public.baba_kingdom_news()'::regprocedure);
  IF strpos(source_sql,new_filter)=0 THEN
    IF cardinality(string_to_array(source_sql,old_filter)) <> 2 THEN
      RAISE EXCEPTION 'Unexpected treasure news filter';
    END IF;
    EXECUTE replace(source_sql,old_filter,new_filter);
  END IF;

  SELECT pg_get_expr(conbin,conrelid) INTO STRICT location_check
  FROM pg_catalog.pg_constraint
  WHERE conrelid='public.baba_game_plays_v3'::regclass
    AND conname='baba_game_plays_v3_location_check' AND contype='c';
  IF strpos(location_check,quote_literal('glacierRoad'))=0 THEN
    EXECUTE format(
      'ALTER TABLE public.baba_game_plays_v3
       DROP CONSTRAINT baba_game_plays_v3_location_check,
       ADD CONSTRAINT baba_game_plays_v3_location_check CHECK ((%s) OR location=''glacierRoad'')',
      location_check);
  END IF;
END;
$glacier_road$;
