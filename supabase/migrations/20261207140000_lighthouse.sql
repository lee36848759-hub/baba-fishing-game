ALTER TABLE public.baba_game_plays_v3 DROP CONSTRAINT baba_game_plays_v3_location_check,
 ADD CONSTRAINT baba_game_plays_v3_location_check CHECK (location IN ('fishing','rocks','deep','mystery','windmill','scylla','egghead','kingdom','lighthouse'));
DO $$
DECLARE original text:=rtrim(pg_get_viewdef('public.baba_catalog'::regclass,true),E'; \n');
BEGIN
 EXECUTE 'CREATE OR REPLACE VIEW public.baba_catalog AS '||original||$catalog$
 UNION ALL SELECT 'lighthouse'::text, unnest(ARRAY['등대지기 대왕곰치','등불우럭','안개광어','잿빛참돔','먹구름농어','밤비늘감성돔','파수꾼방어','검은띠부시리','달그늘삼치','침선대구','종소리민어','밤눈다금바리','균열자바리','잿불붉바리','돌계단능성어','초승달갈치','먹물문어','유령갑오징어','별무리한치','등불황새치','파도창청새치','무월흑새치','석탑녹새치','검은등참다랑어','밤눈눈다랑어','달무리날개다랑어','송곳니이빨다랑어','망루꼬치고기','쇠사슬대왕꼬치고기','검푸른날새기','해무붕장어','수문대왕바리','해저골리앗바리','그림자넙치','잿빛청새리상어','흑철청상아리','망치귀상어','낫날환도상어','장막매가오리','은등갈전갱이']::text[]) $catalog$;
END $$;
