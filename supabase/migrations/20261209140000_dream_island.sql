ALTER TABLE public.baba_game_plays_v3 DROP CONSTRAINT baba_game_plays_v3_location_check,
 ADD CONSTRAINT baba_game_plays_v3_location_check CHECK (location IN ('fishing','rocks','deep','mystery','windmill','scylla','egghead','kingdom','lighthouse','sunkenGate','dreamIsland'));
DO $$
DECLARE original text:=rtrim(pg_get_viewdef('public.baba_catalog'::regclass,true),E'; \n');
BEGIN
 EXECUTE 'CREATE OR REPLACE VIEW public.baba_catalog AS '||original||$catalog$
 UNION ALL SELECT 'dreamIsland'::text, unnest(ARRAY['안개돛가오리', '성문철갑어', '달갈기갈치', '청등산갈치', '먹구름복어', '돌고리곰치', '유리턱아귀', '붉은닻귀상어', '등불초롱어', '폭풍부채새치', '흑요비늘돔', '나팔주둥이실고기', '푸른창황새치', '파도뿔쥐치', '노을볏쏨뱅이', '돌탑그루퍼', '보름달개복치', '검은깃날치', '백야톱가오리', '장막해마', '은사슬꼬치고기', '번개무늬전기가오리', '용골고등어', '종소리민어', '산호관쏠배감펭', '금환눈다랑어', '난파선넙치', '빙하송곳니늑대고기', '별무리철갑상어', '몽환섬지기']::text[]) $catalog$;
END $$;
DO $$
DECLARE original text:=pg_get_functiondef('public.baba_kingdom_news()'::regprocedure);
BEGIN
 IF position('''whaleEye''' in original)=0 THEN RAISE EXCEPTION 'Missing gate treasure announcement'; END IF;
 EXECUTE replace(original,'''whaleEye''','''whaleEye'',''keeperFang'',''keeperScale'',''deepSeaRod''');
END $$;
