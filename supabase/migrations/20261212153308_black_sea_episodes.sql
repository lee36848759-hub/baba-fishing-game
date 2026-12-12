-- Both Black Sea episodes share the original rankings, journal and master roster.
ALTER TABLE public.baba_game_plays_v3
 DROP CONSTRAINT baba_game_plays_v3_location_check,
 ADD CONSTRAINT baba_game_plays_v3_location_check CHECK (location IN (
   'fishing','rocks','deep','mystery','windmill','scylla','egghead','kingdom',
   'lighthouse','sunkenGate','dreamIsland','blackRoad','blackSea'
 ));

DO $$
DECLARE original text := rtrim(pg_get_viewdef('public.baba_catalog'::regclass,true),E'; \n');
BEGIN
 IF EXISTS (SELECT FROM public.baba_catalog WHERE location IN ('blackRoad','blackSea')) THEN
   RAISE EXCEPTION 'Black Sea catalog already exists';
 END IF;
 EXECUTE 'CREATE OR REPLACE VIEW public.baba_catalog WITH (security_invoker=true) AS ' || original || $catalog$
 UNION ALL SELECT 'blackRoad'::text, unnest(ARRAY[
   '대왕뱀장어','대왕돌돔','대왕돗돔','크라켄','폭풍돛새치',
   '스킬라','글라우코스','심연의 장갑상어','왕좌의 백철갑상어','등대지기 대왕곰치',
   '성문지기 백각일각고래','몽환섬지기','우럭','광어','문어',
   '감성돔','농어','능성어','방어','다금바리',
   '대구','참치','부시리','만새기','꼬치삼치',
   '황다랑어','흑새치','참다랑어','청상아리','대왕곰치',
   '귀상어','기계 실러캔스','기계 철갑상어','기계 고래상어','기계 초롱아귀',
   '청동철갑상어','왕실다금바리','왕홀황새치','근위대청상아리','밤눈다금바리',
   '등불황새치','장막매가오리','무월흑새치','흑요실러캔스','은채찍환도상어',
   '왕실쥐가오리','고대검황새치','붉은닻귀상어','폭풍부채새치','장막해마',
   '빙하송곳니늑대고기','별무리철갑상어'
 ]::text[])
 UNION ALL SELECT 'blackSea'::text, unnest(ARRAY[
   '검은 해마','은못전갱이','칼등고등어','그믐청어','흑깃날치',
   '쐐기학공치','쇠비늘감성돔','철투구우럭','핏빛관쏨뱅이','까마귀성대',
   '뿔방패쥐치','사슬갑놀래기','가시철구복어','붉은띠연어','흑요송어',
   '금테비단잉어','무쇠턱대구','밤장막넙치','월식개복치','긴수염메기',
   '철가면아귀','비늘갑농어','녹슨닻그루퍼','검붉은대왕바리','갈고리이빨꼬치고기',
   '칠흑가물치','먹구름곰치','사슬꼬리붕장어','은날갑갈치','심야산갈치',
   '적안용고기','초승달방어','철갑이빨다랑어','흑창참다랑어','파도검황새치',
   '군기돛새치','먹빛매가오리','장막쥐가오리','번개갑전기가오리','흑검톱가오리',
   '철벽철갑상어','가시지느러미청새리상어','쇠망치귀상어','흑월환도상어','심연청상아리',
   '붉은눈고래상어'
 ]::text[])
 $catalog$;
END $$;

-- Only the second *landed* fish is in second_fish. Lure jig pairs share the
-- landing timestamp as before. Black Road bosses use their actual landing time.
CREATE OR REPLACE VIEW public.baba_landed_fish WITH (security_invoker=true) AS
 SELECT id,member_id,nickname,location,species,weight_kg,length_cm,caught_at
 FROM public.baba_game_plays_v3 WHERE caught_at IS NOT NULL
 UNION ALL
 SELECT id,member_id,nickname,location,second_fish->>'name',
        (second_fish->>'kg')::numeric,(second_fish->>'cm')::integer,
        coalesce((second_fish->>'landedAt')::timestamptz,caught_at)
 FROM public.baba_game_plays_v3 WHERE second_fish IS NOT NULL AND caught_at IS NOT NULL;

-- A Black Road trip uses one quota row and two separate, retryable saveCatch
-- receipts. The boss is generated at launch but activated only on first landing.
CREATE OR REPLACE FUNCTION public.baba_rpg_commit(m text,n text,rev bigint,body jsonb,op text,id uuid,payload jsonb)
 RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public','pg_temp'
AS $function$
DECLARE
 prev jsonb;
 actual bigint;
 base jsonb := '{}';
 f jsonb;
 pending jsonb;
 road_id uuid;
 next_id uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(m,311));
 SELECT result INTO prev FROM baba_rpg_receipts WHERE member_id=m AND action=op AND request_id=id;
 IF FOUND THEN RETURN prev; END IF;
 SELECT revision,state->'trips'->(id::text) INTO actual,pending FROM baba_rpg_profiles WHERE member_id=m;
 IF coalesce(actual,0)<>rev THEN RAISE EXCEPTION 'RPG_CONFLICT'; END IF;

 IF op='start' THEN
  -- Never let a second-stage identifier start another trip.
  IF pending ? 'roadPlayId' OR EXISTS (
    SELECT FROM baba_rpg_receipts WHERE member_id=m AND action='saveCatch' AND request_id=id
  ) THEN RAISE EXCEPTION 'INVALID_PLAY'; END IF;
  f=payload->'catch';
  IF f->>'loc'='blackRoad' AND (f ? 'secondFish' OR f ? 'nextFight' OR
    (body->'trips'->(id::text)->'nextFight'->>'boss') IS DISTINCT FROM 'true') THEN
    RAISE EXCEPTION 'INVALID_PLAY';
  END IF;
  base=baba_rpg_start_with_quota(id,m,n,f->>'loc',f->>'name',(f->>'kg')::numeric,(f->>'cm')::integer,
    (f->>'score')::integer,coalesce((f->>'bungman')::boolean,false));
  IF f->'secondFish' IS NOT NULL THEN
    UPDATE baba_game_plays_v3 SET second_fish=f->'secondFish'
    WHERE baba_game_plays_v3.id=baba_rpg_commit.id AND member_id=m;
  END IF;
  base=base||(payload-'remaining');
 ELSIF op='rpg' AND payload ? 'crafted' THEN
  base=jsonb_build_object('crafted',payload->>'crafted');
 ELSIF op='saveCatch' THEN
  base=payload;
  IF payload ? 'roadPlayId' THEN
    road_id=(payload->>'roadPlayId')::uuid;
    -- Take identity and measurements from the committed first receipt. Never
    -- turn the boss into a catch merely because it was rolled or displayed.
    SELECT result->'nextFight' INTO f FROM baba_rpg_receipts
     WHERE member_id=m AND action='saveCatch' AND request_id=road_id
       AND result->>'nextPlayId'=id::text;
    IF f->>'roadPlayId' IS DISTINCT FROM road_id::text OR
       pending->>'roadPlayId' IS DISTINCT FROM road_id::text OR
       pending->>'loc' IS DISTINCT FROM 'blackRoad' OR
       f->>'boss' IS DISTINCT FROM 'true' OR coalesce((f->>'overload')::boolean,false) THEN
      RAISE EXCEPTION 'INVALID_OR_EXPIRED_PLAY';
    END IF;
    UPDATE baba_game_plays_v3 p
       SET second_fish=jsonb_build_object('name',f->>'name','kg',f->'kg','cm',f->'cm','landedAt',statement_timestamp())
     WHERE p.id=road_id AND p.member_id=m AND p.location='blackRoad'
       AND p.caught_at IS NOT NULL AND p.second_fish IS NULL
       AND p.started_at>=statement_timestamp()-interval '24 hours';
    IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_OR_EXPIRED_PLAY'; END IF;
  ELSE
    IF pending->>'loc'='blackRoad' OR payload ? 'nextPlayId' THEN
      next_id=(payload->>'nextPlayId')::uuid;
      f=payload->'nextFight';
      IF next_id IS NULL OR next_id=id OR pending->>'loc' IS DISTINCT FROM 'blackRoad' OR
         f->>'roadPlayId' IS DISTINCT FROM id::text OR f->>'loc' IS DISTINCT FROM 'blackRoad' OR
         f->>'boss' IS DISTINCT FROM 'true' OR (f-'roadPlayId') IS DISTINCT FROM pending->'nextFight' OR
         body->'trips'->(next_id::text) IS DISTINCT FROM f OR
         EXISTS (SELECT FROM baba_game_plays_v3 p WHERE p.id=next_id) THEN
        RAISE EXCEPTION 'INVALID_OR_EXPIRED_PLAY';
      END IF;
    END IF;
    IF NOT baba_v3_land(m,id) THEN RAISE EXCEPTION 'INVALID_OR_EXPIRED_PLAY'; END IF;
  END IF;
 END IF;
 INSERT INTO baba_rpg_profiles VALUES(m,rev+1,body)
 ON CONFLICT(member_id) DO UPDATE SET revision=excluded.revision,state=excluded.state;
 INSERT INTO baba_rpg_receipts VALUES(m,op,id,base);
 RETURN base;
END $function$;

-- The second encounter has its own receipt ID. News is keyed by that receipt
-- so a boss treasure cannot suppress the first encounter's announcement.
CREATE OR REPLACE FUNCTION public.baba_record_treasure_news()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public','pg_temp'
AS $function$
BEGIN
 IF new.result ? 'roadPlayId' THEN
  IF (new.result->>'announce')::boolean AND new.result->>'landedDrop' IS NOT NULL THEN
   INSERT INTO public.baba_rpg_treasure_news(play_id,nickname,item_id,found_at)
   SELECT new.request_id,p.nickname,new.result->>'landedDrop',statement_timestamp()
   FROM public.baba_game_plays_v3 p WHERE p.id=(new.result->>'roadPlayId')::uuid
     AND p.member_id=new.member_id AND p.second_fish IS NOT NULL
   ON CONFLICT(play_id) DO NOTHING;
  END IF;
  RETURN new;
 END IF;
 INSERT INTO public.baba_rpg_treasure_news(play_id,nickname,item_id,found_at)
 SELECT p.id,p.nickname,coalesce(new.result->>'landedDrop',r.result #>> '{catch,drop}'),p.caught_at
 FROM public.baba_rpg_receipts r
 JOIN public.baba_game_plays_v3 p ON p.id=r.request_id AND p.member_id=r.member_id
 WHERE r.request_id=new.request_id AND r.member_id=new.member_id AND r.action='start'
   AND p.caught_at IS NOT NULL AND coalesce((new.result->>'announce')::boolean,
    (r.result #>> '{catch,announce}')::boolean,(r.result #>> '{catch,drop}') ~ '^(a[0-6]|ancient(rod|reel)[0-2]|rust(Rod|Reel))$')
 ON CONFLICT(play_id) DO NOTHING;
 RETURN new;
END $function$;

CREATE OR REPLACE FUNCTION public.baba_extra_component_news()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public','pg_temp'
AS $function$
BEGIN
 INSERT INTO public.baba_rpg_treasure_news(play_id,nickname,item_id,found_at)
 SELECT md5(new.request_id::text||'/egghead-part')::uuid,p.nickname,new.result->>'landedExtraDrop',
   CASE WHEN new.result ? 'roadPlayId' THEN statement_timestamp() ELSE p.caught_at END
 FROM public.baba_game_plays_v3 p
 WHERE p.id=coalesce((new.result->>'roadPlayId')::uuid,new.request_id)
   AND p.member_id=new.member_id AND p.caught_at IS NOT NULL
 ON CONFLICT(play_id) DO NOTHING;
 RETURN new;
END $function$;

CREATE OR REPLACE FUNCTION public.baba_kingdom_news()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public','pg_temp'
AS $function$
BEGIN
 INSERT INTO public.baba_rpg_treasure_news(play_id,nickname,item_id,found_at)
 SELECT md5(new.request_id::text||'/kingdom/'||drops.seq::text)::uuid,p.nickname,drops.item,
   CASE WHEN new.result ? 'roadPlayId' THEN statement_timestamp() ELSE p.caught_at END
 FROM public.baba_game_plays_v3 p
 CROSS JOIN jsonb_array_elements_text(new.result->'kingdomDrops') WITH ORDINALITY drops(item,seq)
 WHERE p.id=coalesce((new.result->>'roadPlayId')::uuid,new.request_id)
   AND p.member_id=new.member_id AND p.caught_at IS NOT NULL
   AND (drops.item IN ('secretScroll','bladeNecklace','whiteHorn','whaleEye','keeperFang','keeperScale',
     'deepSeaRod','rainbowReel','rodScroll','blackKnightRod','blackKnightReel','blackKnightSpearTip')
    OR drops.item ~ '^(guardianRing([3-5][0-9]|60)|knightBelt([5-9]|10))$')
 ON CONFLICT(play_id) DO NOTHING;
 RETURN new;
END $function$;

REVOKE ALL ON public.baba_catalog,public.baba_landed_fish FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.baba_catalog,public.baba_landed_fish TO service_role;
REVOKE EXECUTE ON FUNCTION public.baba_rpg_commit(text,text,bigint,jsonb,text,uuid,jsonb),
 public.baba_record_treasure_news(),public.baba_extra_component_news(),public.baba_kingdom_news()
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.baba_rpg_commit(text,text,bigint,jsonb,text,uuid,jsonb),
 public.baba_record_treasure_news(),public.baba_extra_component_news(),public.baba_kingdom_news() TO service_role;
