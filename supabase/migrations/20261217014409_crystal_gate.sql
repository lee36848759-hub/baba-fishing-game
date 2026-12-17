-- 크리스탈성 입구. Keep the catalog, masters and ranking grants intact.
-- Only a successful landing can set the gate flag on the account's RPG state.
DO $crystal_gate$
DECLARE
  roster CONSTANT text[] := ARRAY[
    '유리 고래',
    '청수정나비돔', '분홍창문나비돔', '금실달나비돔', '은관깃대돔',
    '수문장감성돔', '장미비늘참돔', '호박방패돌돔', '빛무리황돔',
    '수정촉가시볼락', '홍옥불꽃감펭', '황금가시쏠배감펭', '유리꽃사자감펭',
    '물방울가시복', '벚꽃수정복', '일광별복', '백금가시복',
    '청유리날치', '자운나비날치', '황수정날개성대', '하늘거울비행어',
    '벽옥비단잉어', '홍련술잉어', '금박유리잉어', '순백너울잉어',
    '푸른창돛새치', '자수정검황새치', '태양돛청새치', '백금검새치',
    '성벽그늘방어', '석류빛참다랑어', '금빛화살삼치', '수정갑옷다랑어',
    '푸른구슬아귀', '자줏빛종초롱아귀', '금등불아귀', '유리별초롱아귀',
    '용린수정어', '연꽃수염용어', '금사슬용어', '백야운룡어',
    '비취물결갈치', '자수정리본갈치', '금관산갈치', '햇무리산갈치',
    '물빛방패철갑상어', '자옥별철갑상어', '황금성문철갑상어', '은빛요새철갑상어',
    '유리날개가오리', '장밋빛매가오리', '태양무늬가오리', '천공수정쥐가오리',
    '남옥송곳니상어', '홍옥범상어', '해오름청상아리', '성문지기백상아리',
    '청금석실러캔스', '수정인장실러캔스', '금고리갑주어', '왕실문장갑주어'
  ];
  previous_catalog text;
  location_check text;
  source_sql text;
  old_news CONSTANT text := $old$'captainHat','captainJacket','captainBoots','soulNecklace')$old$;
  new_news CONSTANT text := $new$'captainHat','captainJacket','captainBoots','soulNecklace','crystalTiara','crystalBrooch')
    OR drops.item ~ '^crystalBrooch_(5[1-9]|[6-9][0-9]|100)$'$new$;
BEGIN
  PERFORM pg_catalog.set_config('lock_timeout','4s',true);

  IF NOT EXISTS (SELECT FROM public.baba_catalog WHERE location='crystalGate') THEN
    previous_catalog := rtrim(pg_get_viewdef('public.baba_catalog'::regclass, false), E'; \t\r\n');
    EXECUTE format(
      'CREATE OR REPLACE VIEW public.baba_catalog WITH (security_invoker=true) AS
       %s UNION ALL SELECT ''crystalGate''::text, unnest(%L::text[])',
      previous_catalog, roster);
  END IF;
  IF (SELECT count(*) FROM public.baba_catalog WHERE location='crystalGate') <> 61
     OR EXISTS (SELECT unnest(roster) EXCEPT SELECT species FROM public.baba_catalog WHERE location='crystalGate') THEN
    RAISE EXCEPTION 'Inconsistent Crystal Gate species catalog';
  END IF;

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
  IF strpos(location_check,quote_literal('crystalGate'))=0 THEN
    EXECUTE format(
      'ALTER TABLE public.baba_game_plays_v3
       DROP CONSTRAINT baba_game_plays_v3_location_check,
       ADD CONSTRAINT baba_game_plays_v3_location_check CHECK ((%s) OR location=''crystalGate'')',
      location_check);
  END IF;
END;
$crystal_gate$;
