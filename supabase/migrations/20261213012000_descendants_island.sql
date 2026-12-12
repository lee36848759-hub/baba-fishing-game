-- This island has 100 ordinary species and no boss. All fish are required
-- by the existing point-specific journal and completion ranking.
ALTER TABLE public.baba_game_plays_v3
 DROP CONSTRAINT baba_game_plays_v3_location_check,
 ADD CONSTRAINT baba_game_plays_v3_location_check CHECK (location IN (
   'fishing','rocks','deep','mystery','windmill','scylla','egghead','kingdom',
   'lighthouse','sunkenGate','dreamIsland','blackRoad','blackSea','descendantsSea'
 ));

DO $$
DECLARE original text := rtrim(pg_get_viewdef('public.baba_catalog'::regclass,true),E'; \n');
BEGIN
 IF EXISTS (SELECT FROM public.baba_catalog WHERE location='descendantsSea') THEN
   RAISE EXCEPTION 'Descendants Island already exists';
 END IF;
 EXECUTE 'CREATE OR REPLACE VIEW public.baba_catalog WITH (security_invoker=true) AS ' || original || $catalog$
 UNION ALL SELECT 'descendantsSea'::text, unnest(ARRAY[
   '해바라기나비고기','초승달나비고기','구름나비고기','금실깃대돔','비단천사고기',
   '남옥양쥐돔','산호왕관쥐치','파란뿔쥐치','연꽃제비활치','금빛반달돔',
   '바다유리흰동가리','살구흰동가리','보랏빛자리돔','햇살줄돔','진주담셀',
   '별모래놀래기','비취혹돔','파랑앵무고기','무지개세줄놀래기','동백꽃용치놀래기',
   '아침놀전갱이','물방울전갱이','노랑리본방어','금꼬리부시리','라임빛잿방어',
   '은실고등어','물결무늬삼치','진주눈정어리','바람깃날치','비취날개날치',
   '노을빛참돔','흰돛감성돔','산호벤자리','황토성돌돔','파도꽃벵에돔',
   '달무리옥돔','청금석옥두어','유리점돗돔','장미꽃금눈돔','별사탕청돔',
   '청록점그루퍼','복숭아바리','바위꽃다금바리','청동종능성어','망루붉바리',
   '빛무늬자바리','왕관농어','잔물결민어','금수염촉수','바닷바람숭어',
   '연분홍쏨뱅이','유리날개성대','꽃불쏠배감펭','바다공작양태','금구슬가시복',
   '청자거북복','해바라기복어','별빛넙치','모래꽃가자미','물방울개복치',
   '수국곰치','꿀무늬곰치','초록리본장어','은사다리붕장어','옥빛산갈치',
   '금바늘학공치','긴나팔주둥이','산들바람꼬치고기','은빛쐐기갈치','황금솔방울실고기',
   '푸른종만새기','금갈기만새기','산호등가다랑어','황금지느러미다랑어','별눈참다랑어',
   '옥색날개다랑어','천문대돛새치','아침별청새치','왕국문장황새치','구름꼬리흑새치',
   '금모래노랑가오리','진주등매가오리','돛구름쥐가오리','옥빛톱가오리','하늘점전기가오리',
   '별무늬수염상어','백사장레몬상어','은월귀상어','리본환도상어','구름섬고래상어',
   '분홍산호해마','바다풀잎해룡','별빛수정새우','해바라기닭새우','황금조개꽃게',
   '청금석소라게','보석무늬갑오징어','유리등한치','쪽빛고리문어','왕국나선앵무조개'
 ]::text[])
 $catalog$;
 IF (SELECT count(DISTINCT species) FROM public.baba_catalog WHERE location='descendantsSea') <> 100 THEN
   RAISE EXCEPTION 'Descendants Island requires 100 distinct species';
 END IF;
END $$;

-- A purchase request names an epic family and grade. The server supplies
-- match_key from the actual stock item. The transfer keeps that exact item
-- key, not the family key. Lab gear can still be listed by its owner, but
-- must never satisfy a request for a regular, non-upgraded item.
DO $$
DECLARE
 original text := pg_get_functiondef('public.baba_market_request_trade(text,text,bigint,jsonb,text,uuid,uuid,text,text,bigint,bigint)'::regprocedure);
 old_test text := $old$req.item !~ '^want_(rod|reel)_[SABC]$'$old$;
 new_test text := $new$(left(item_key,4)='lab_' or req.item !~ '^want_(rod|reel|fusionRod|fusionReel)_[SABC]$')$new$;
BEGIN
 IF position(old_test IN original)=0 THEN
   RAISE EXCEPTION 'Unexpected market request validation rule';
 END IF;
 EXECUTE replace(original,old_test,new_test);
END $$;
REVOKE ALL ON public.baba_catalog FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.baba_catalog TO service_role;
REVOKE EXECUTE ON FUNCTION public.baba_market_request_trade(text,text,bigint,jsonb,text,uuid,uuid,text,text,bigint,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.baba_market_request_trade(text,text,bigint,jsonb,text,uuid,uuid,text,text,bigint,bigint) TO service_role;
