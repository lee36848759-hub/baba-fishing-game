-- Ghost Island uses the existing one-cast settlement, discovery and ranking paths.
-- Extend the catalog in place so the dependent master view keeps its identity and grants.
DO $ghost_island$
DECLARE
  roster CONSTANT text[] := ARRAY[
    '해적선장',
    '초승달비늘돔', '노을왕관참돔', '검은닻돌돔', '은촛대황돔',
    '남옥참다랑어', '황금뱃길방어', '폭풍눈참치', '은빛나침반삼치',
    '밤하늘돛새치', '불꽃깃청새치', '난파선황새치', '백야깃발새치',
    '자수정초롱아귀', '해무등불아귀', '금빛미끼아귀', '망자의횃불아귀',
    '핏빛부채감펭', '유리관쏠배감펭', '산호깃양볼락', '바다종가시볼락',
    '비취날개성대', '잉크깃날치', '은하수나비성대', '해질녘불새치',
    '용골비단갈치', '월식산갈치', '푸른수염용어', '심야꽃댕기갈치',
    '보물함철갑어', '청동점실러캔스', '석양비늘철갑어', '고대문장용어',
    '황혼늑대고기', '옻빛송곳니바리', '바다안개꼼치', '녹슨별돗돔',
    '밤바다백상어', '은사슬범상어', '심연등불상어', '검은깃발상어',
    '유령 초승달비늘돔', '유령 노을왕관참돔', '유령 검은닻돌돔', '유령 은촛대황돔',
    '유령 남옥참다랑어', '유령 황금뱃길방어', '유령 폭풍눈참치', '유령 은빛나침반삼치',
    '유령 밤하늘돛새치', '유령 불꽃깃청새치', '유령 난파선황새치', '유령 백야깃발새치',
    '유령 자수정초롱아귀', '유령 해무등불아귀', '유령 금빛미끼아귀', '유령 망자의횃불아귀',
    '유령 핏빛부채감펭', '유령 유리관쏠배감펭', '유령 산호깃양볼락', '유령 바다종가시볼락',
    '유령 비취날개성대', '유령 잉크깃날치', '유령 은하수나비성대', '유령 해질녘불새치',
    '유령 용골비단갈치', '유령 월식산갈치', '유령 푸른수염용어', '유령 심야꽃댕기갈치',
    '유령 보물함철갑어', '유령 청동점실러캔스', '유령 석양비늘철갑어', '유령 고대문장용어',
    '유령 황혼늑대고기', '유령 옻빛송곳니바리', '유령 바다안개꼼치', '유령 녹슨별돗돔',
    '유령 밤바다백상어', '유령 은사슬범상어', '유령 심연등불상어', '유령 검은깃발상어'
  ];
  previous_catalog text;
  location_check text;
  routine regprocedure;
  source_sql text;
  old_slots CONSTANT text := $old$h.value->'shirt',h.value->'pants'$old$;
  new_slots CONSTANT text := $new$h.value->'shirt',h.value->'shirt2',h.value->'pants',h.value->'boots'$new$;
  old_news CONSTANT text := $old$'cursedRod','cursedReel','cursedRing'$old$;
  new_news CONSTANT text := $new$'cursedRod','cursedReel','cursedRing',
     'captainHat','captainJacket','captainBoots','soulNecklace'$new$;
BEGIN
  PERFORM pg_catalog.set_config('lock_timeout','4s',true);

  IF NOT EXISTS (SELECT FROM public.baba_catalog WHERE location='ghostIsland') THEN
    previous_catalog := rtrim(pg_get_viewdef('public.baba_catalog'::regclass, false), E'; \t\r\n');
    EXECUTE format(
      'CREATE OR REPLACE VIEW public.baba_catalog WITH (security_invoker=true) AS
       %s UNION ALL SELECT ''ghostIsland''::text, unnest(%L::text[])',
      previous_catalog, roster);
  END IF;
  IF (SELECT count(*) FROM public.baba_catalog WHERE location='ghostIsland') <> 81
     OR EXISTS (SELECT unnest(roster) EXCEPT SELECT species FROM public.baba_catalog WHERE location='ghostIsland') THEN
    RAISE EXCEPTION 'Inconsistent Ghost Island species catalog';
  END IF;

  -- Extend only the equipped-unit counts in both directions of the market.
  -- Keep every other live check, receipt, lock, privilege and function signature.
  FOREACH routine IN ARRAY ARRAY[
    'public.baba_market_trade(text,text,bigint,jsonb,text,uuid,uuid,text,bigint,bigint,text,boolean)'::regprocedure,
    'public.baba_market_request_trade(text,text,bigint,jsonb,text,uuid,uuid,text,text,bigint,bigint)'::regprocedure
  ] LOOP
    source_sql := pg_get_functiondef(routine);
    IF strpos(source_sql,new_slots)=0 THEN
      IF cardinality(string_to_array(source_sql,old_slots)) <> 2 THEN
        RAISE EXCEPTION 'Unexpected clothing slot checks in %', routine;
      END IF;
      EXECUTE replace(source_sql,old_slots,new_slots);
    END IF;
  END LOOP;

  -- Boss treasure is committed via kingdomDrops on the existing landing receipt.
  source_sql := pg_get_functiondef('public.baba_kingdom_news()'::regprocedure);
  IF strpos(source_sql,new_news)=0 THEN
    IF cardinality(string_to_array(source_sql,old_news)) <> 2 THEN
      RAISE EXCEPTION 'Unexpected landing news filter';
    END IF;
    EXECUTE replace(source_sql,old_news,new_news);
  END IF;

  -- Take the plays-table lock last. Widen the existing check without dropping
  -- any allowed locations or changing the constraints on the two batch modes.
  SELECT pg_get_expr(conbin,conrelid) INTO STRICT location_check
  FROM pg_catalog.pg_constraint
  WHERE conrelid='public.baba_game_plays_v3'::regclass
    AND conname='baba_game_plays_v3_location_check' AND contype='c';
  IF strpos(location_check,quote_literal('ghostIsland'))=0 THEN
    EXECUTE format(
      'ALTER TABLE public.baba_game_plays_v3
       DROP CONSTRAINT baba_game_plays_v3_location_check,
       ADD CONSTRAINT baba_game_plays_v3_location_check CHECK ((%s) OR location=''ghostIsland'')',
      location_check);
  END IF;
END;
$ghost_island$;
