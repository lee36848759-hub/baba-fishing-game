-- Include the three new rewards in the existing landing and timed-trial news feeds.
-- Later temple stages keep the expedition under the first play id.
CREATE OR REPLACE FUNCTION public.baba_kingdom_news()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
 INSERT INTO public.baba_rpg_treasure_news(play_id,nickname,item_id,found_at)
 SELECT md5(new.request_id::text||'/kingdom/'||drops.seq::text)::uuid,p.nickname,drops.item,
   CASE WHEN new.result ? 'roadPlayId' OR new.result ? 'poseidonPlayId' THEN statement_timestamp() ELSE p.caught_at END
 FROM public.baba_game_plays_v3 p
 CROSS JOIN jsonb_array_elements_text(new.result->'kingdomDrops') WITH ORDINALITY drops(item,seq)
 WHERE p.id=coalesce((new.result->>'roadPlayId')::uuid,(new.result->>'poseidonPlayId')::uuid,new.request_id)
   AND p.member_id=new.member_id AND p.caught_at IS NOT NULL
   AND (drops.item IN ('secretScroll','bladeNecklace','ancientRoyalCrown','whaleEye','keeperFang','keeperScale',
     'deepSeaRod','rainbowReel','blackKnightRod','blackKnightReel','blackKnightSpearTip',
     'cursedRod','cursedReel','cursedRing')
    OR drops.item ~ '^(guardianRing([3-5][0-9]|60)|knightBelt([5-9]|10))$')
 ON CONFLICT(play_id) DO NOTHING;
 RETURN new;
END $function$;

CREATE OR REPLACE FUNCTION public.baba_dark_treasure_news()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  insert into public.baba_rpg_treasure_news(play_id,nickname,item_id,found_at)
  select md5(new.request_id::text||'/dark/'||d.item)::uuid,p.nickname,d.item,p.caught_at
    from public.baba_game_plays_v3 p
    cross join lateral jsonb_array_elements_text(new.result->'darkDrops') as d(item)
   where p.id=new.request_id and p.member_id=new.member_id
     and p.location='darkSea' and p.caught_at is not null
     and d.item in ('eclipseRing','predatorNecklace','fullMoonJig','cursedRod','cursedReel','cursedRing')
  on conflict(play_id) do nothing;
  return new;
end $function$;
