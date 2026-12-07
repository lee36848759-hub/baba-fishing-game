ALTER TABLE public.baba_game_plays_v3 DROP CONSTRAINT baba_game_plays_v3_location_check,
 ADD CONSTRAINT baba_game_plays_v3_location_check CHECK (location IN ('fishing','rocks','deep','mystery','windmill','scylla','egghead','kingdom'));
DO $$
DECLARE original text:=rtrim(pg_get_viewdef('public.baba_catalog'::regclass,true),E'; \n');
BEGIN
 EXECUTE 'CREATE OR REPLACE VIEW public.baba_catalog AS '||original||$catalog$
 UNION ALL SELECT 'kingdom'::text, unnest(ARRAY['왕좌의 백철갑상어','성벽우럭','산호광어','청기와참돔','비단감성돔','황동쥐치','문지기농어','유리한치','청등삼치','은촛대갈치','자수정갑오징어','해자민어','호박붉바리','성배방어','왕관혹돔','돌문자바리','청동능성어','유리비늘돗돔','청옥대구','금띠부시리','성탑꼬치고기','깃발날새기','보석문어','월광넙치','은갑갈치','수정민어','금관농어','기사방어','금갑참치','청동철갑상어','창날황새치','성루대왕곰치','은방패가오리','깃창흑새치','왕실다금바리','백은귀상어','청금환도상어','용문골리앗바리','성문참다랑어','흑요석청새치','옥좌매가오리','근위대청상아리','왕홀황새치','황금대왕바리','심연의흑새치']::text[]) $catalog$;
END $$;
CREATE FUNCTION public.baba_kingdom_news() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
 INSERT INTO baba_rpg_treasure_news(play_id,nickname,item_id,found_at)
 SELECT md5(p.id::text||'/kingdom/'||drops.seq::text)::uuid,p.nickname,drops.item,p.caught_at
 FROM baba_game_plays_v3 p CROSS JOIN jsonb_array_elements_text(new.result->'kingdomDrops') WITH ORDINALITY drops(item,seq)
 WHERE p.id=new.request_id AND p.member_id=new.member_id AND p.caught_at IS NOT NULL AND drops.item IN ('secretScroll','bladeNecklace')
 ON CONFLICT(play_id) DO NOTHING;
 RETURN new;
END $$;
CREATE TRIGGER baba_kingdom_news_on_land AFTER INSERT ON public.baba_rpg_receipts FOR EACH ROW
 WHEN (new.action='saveCatch' AND new.result ? 'kingdomDrops') EXECUTE FUNCTION public.baba_kingdom_news();
CREATE OR REPLACE FUNCTION public.baba_rpg_commit(m text, n text, rev bigint, body jsonb, op text, id uuid, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare prev jsonb; actual bigint; base jsonb='{}'; f jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(m,311));
 select result into prev from baba_rpg_receipts where member_id=m and action=op and request_id=id;
 if found then return prev; end if;
 select revision into actual from baba_rpg_profiles where member_id=m;
 if coalesce(actual,0)<>rev then raise exception 'RPG_CONFLICT'; end if;
 if op='start' then
  f=payload->'catch';
  base=baba_rpg_start_with_quota(id,m,n,f->>'loc',f->>'name',(f->>'kg')::numeric,(f->>'cm')::integer,(f->>'score')::integer,coalesce((f->>'bungman')::boolean,false));
  if f->'secondFish' is not null then
   update baba_game_plays_v3 set second_fish=f->'secondFish' where baba_game_plays_v3.id=baba_rpg_commit.id and member_id=m;
  end if;
  base=base||(payload-'remaining');
 elsif op='rpg' and payload ? 'crafted' then
  base=jsonb_build_object('crafted',payload->>'crafted');
 elsif op='saveCatch' then
  base=payload;
  if not baba_v3_land(m,id) then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;
 end if;
 insert into baba_rpg_profiles values(m,rev+1,body) on conflict(member_id) do update set revision=excluded.revision,state=excluded.state;
 insert into baba_rpg_receipts values(m,op,id,base);
 return base;
end;$function$;
