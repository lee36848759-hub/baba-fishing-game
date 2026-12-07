ALTER TABLE public.baba_game_plays_v3 DROP CONSTRAINT baba_game_plays_v3_location_check,
 ADD CONSTRAINT baba_game_plays_v3_location_check CHECK (location IN ('fishing','rocks','deep','mystery','windmill','scylla','egghead','kingdom','lighthouse','sunkenGate'));
DO $$
DECLARE original text:=rtrim(pg_get_viewdef('public.baba_catalog'::regclass,true),E'; \n');
BEGIN
 EXECUTE 'CREATE OR REPLACE VIEW public.baba_catalog AS '||original||$catalog$
 UNION ALL SELECT 'sunkenGate'::text, unnest(ARRAY['은갑청어','푸른실까나리','자수정자리돔','물결등고등어','은점정어리','검은돌망둑','금눈전갱이','홍깃학공치','청회숭어','비단놀래기','은날개날치','표범무늬쥐치','동빛참돔','은침동갈치','홍가시쑤기미','화강암볼락','남빛바리','먹갑옷감성돔','별점넙치','자줏깃쏠배감펭','투구성대','은리본갈치','성벽붕장어','대리석가오리','자줏빛돌문어','백묵갑오징어','회랑암초상어','성문참다랑어','거울병어','낫지느러미꼬치고기','유령은상어','가시왕관초롱아귀','붉은볏산갈치','쪽빛늑대장어','청동갑철갑상어','흑요실러캔스','자주망토대왕오징어','은망치귀상어','왕실쥐가오리','고대검황새치','상아톱가오리','황금문장대왕바리','은채찍환도상어','창기병청새치','성문지기 백각일각고래']::text[]) $catalog$;
END $$;
DO $$
DECLARE original text:=pg_get_functiondef('public.baba_kingdom_news()'::regprocedure);
BEGIN
 IF position('''secretScroll'',''bladeNecklace''' in original)=0 THEN RAISE EXCEPTION 'Unexpected treasure announcement function'; END IF;
 EXECUTE replace(original,'''secretScroll'',''bladeNecklace''','''secretScroll'',''bladeNecklace'',''whiteHorn'',''whaleEye'',''rodScroll'',''blackKnightRod'',''blackKnightReel''');
END $$;
