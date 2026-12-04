ALTER TABLE public.baba_game_plays_v3 DROP CONSTRAINT baba_game_plays_v3_location_check,
 ADD CONSTRAINT baba_game_plays_v3_location_check CHECK (location IN ('fishing','rocks','deep','mystery','windmill','scylla','egghead'));
CREATE OR REPLACE VIEW public.baba_catalog AS
SELECT pool.location,
    pool.species
   FROM ( VALUES ('fishing'::text,'대왕뱀장어'::text), ('fishing'::text,'우럭'::text), ('fishing'::text,'광어'::text), ('fishing'::text,'참돔'::text), ('fishing'::text,'쥐치'::text), ('fishing'::text,'갑오징어'::text), ('fishing'::text,'한치'::text), ('fishing'::text,'문어'::text), ('rocks'::text,'대왕돌돔'::text), ('rocks'::text,'감성돔'::text), ('rocks'::text,'농어'::text), ('rocks'::text,'참돔'::text), ('rocks'::text,'우럭'::text), ('rocks'::text,'부시리'::text), ('rocks'::text,'붉바리'::text), ('rocks'::text,'능성어'::text), ('deep'::text,'대왕돗돔'::text), ('deep'::text,'방어'::text), ('deep'::text,'부시리'::text), ('deep'::text,'삼치'::text), ('deep'::text,'대구'::text), ('deep'::text,'민어'::text), ('deep'::text,'참치'::text), ('deep'::text,'다금바리'::text), ('deep'::text,'자바리'::text), ('deep'::text,'붉바리'::text), ('deep'::text,'능성어'::text), ('deep'::text,'갈치'::text), ('mystery'::text,'크라켄'::text), ('mystery'::text,'우럭'::text), ('mystery'::text,'광어'::text), ('mystery'::text,'참돔'::text), ('mystery'::text,'쥐치'::text), ('mystery'::text,'갑오징어'::text), ('mystery'::text,'한치'::text), ('mystery'::text,'문어'::text), ('mystery'::text,'감성돔'::text), ('mystery'::text,'농어'::text), ('mystery'::text,'부시리'::text), ('mystery'::text,'붉바리'::text), ('mystery'::text,'능성어'::text), ('mystery'::text,'방어'::text), ('mystery'::text,'삼치'::text), ('mystery'::text,'대구'::text), ('mystery'::text,'민어'::text), ('mystery'::text,'참치'::text), ('mystery'::text,'다금바리'::text), ('mystery'::text,'자바리'::text), ('mystery'::text,'갈치'::text)) pool(location, species)
UNION ALL
 SELECT 'windmill'::text AS location,
    species.species
   FROM unnest(ARRAY['날치'::text, '만새기'::text, '꼬치삼치'::text, '학공치'::text, '꽁치'::text, '전갱이'::text, '고등어'::text, '청어'::text, '정어리'::text, '멸치'::text, '숭어'::text, '샛줄멸'::text, '참돔'::text, '감성돔'::text, '돌돔'::text, '벵에돔'::text, '쥐치'::text, '말쥐치'::text, '우럭'::text, '광어'::text, '양태'::text, '성대'::text, '노래미'::text, '쏨뱅이'::text, '농어'::text, '방어'::text, '부시리'::text, '삼치'::text, '황다랑어'::text, '폭풍돛새치'::text]) species(species)
UNION ALL
 SELECT 'scylla'::text AS location,
    unnest(ARRAY['스킬라'::text, '글라우코스'::text, '광어'::text, '농어'::text, '방어'::text, '부시리'::text, '삼치'::text, '대구'::text, '민어'::text, '참치'::text, '다금바리'::text, '자바리'::text, '능성어'::text, '갈치'::text, '문어'::text, '만새기'::text, '꼬치삼치'::text, '황다랑어'::text, '황새치'::text, '청새치'::text, '흑새치'::text, '대서양녹새치'::text, '참다랑어'::text, '눈다랑어'::text, '날개다랑어'::text, '이빨다랑어'::text, '꼬치고기'::text, '대왕꼬치고기'::text, '날새기'::text, '유럽붕장어'::text, '대왕곰치'::text, '대왕바리'::text, '대서양골리앗바리'::text, '대서양넙치'::text, '청새리상어'::text, '청상아리'::text, '귀상어'::text, '환도상어'::text, '매가오리'::text, '무명갈전갱이'::text]) AS species
UNION ALL SELECT 'egghead'::text, species FROM unnest(ARRAY['기계 고등어','기계 날치','기계 참다랑어','기계 청새치','기계 돛새치','기계 꼬치고기','기계 만새기','기계 동갈치','기계 붉평치','기계 무명갈전갱이','기계 참돔','기계 자바리','기계 넙치','기계 복어','기계 쏠배감펭','기계 쏨뱅이','기계 곰치','기계 놀래기','기계 나비고기','기계 제비활치','기계 초롱아귀','기계 산갈치','기계 풍선장어','기계 독사고기','기계 샛비늘치','기계 세발치','기계 실러캔스','기계 민태','기계 귀신고기','기계 통구멍','기계 귀상어','기계 환도상어','기계 톱가오리','기계 쥐가오리','기계 철갑상어','기계 황새치','기계 개복치','기계 타폰','기계 고래상어','심연의 장갑상어']) AS species;
CREATE OR REPLACE FUNCTION public.baba_extra_component_news() RETURNS trigger LANGUAGE plpgsql SET search_path TO public,pg_temp AS $$
BEGIN
 INSERT INTO public.baba_rpg_treasure_news(play_id,nickname,item_id,found_at)
 SELECT md5(p.id::text || '/egghead-part')::uuid,p.nickname,new.result->>'landedExtraDrop',p.caught_at
 FROM public.baba_game_plays_v3 p WHERE p.id=new.request_id AND p.member_id=new.member_id AND p.caught_at IS NOT NULL
 ON CONFLICT (play_id) DO NOTHING;
 RETURN new;
END $$;
CREATE TRIGGER baba_extra_component_on_land AFTER INSERT ON public.baba_rpg_receipts FOR EACH ROW
 WHEN (new.action='saveCatch' AND new.result->>'landedExtraDrop' IN ('rodPart1','rodPart2','rodPart3','reelPart1','reelPart2','reelPart3')) EXECUTE FUNCTION public.baba_extra_component_news();