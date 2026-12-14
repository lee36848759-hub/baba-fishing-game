CREATE OR REPLACE FUNCTION public.baba_kingdom_news()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
 INSERT INTO public.baba_rpg_treasure_news(play_id,nickname,item_id,found_at)
 SELECT md5(new.request_id::text||'/kingdom/'||drops.seq::text)::uuid,p.nickname,drops.item,
   CASE WHEN new.result ? 'roadPlayId' THEN statement_timestamp() ELSE p.caught_at END
 FROM public.baba_game_plays_v3 p
 CROSS JOIN jsonb_array_elements_text(new.result->'kingdomDrops') WITH ORDINALITY drops(item,seq)
 WHERE p.id=coalesce((new.result->>'roadPlayId')::uuid,new.request_id)
   AND p.member_id=new.member_id AND p.caught_at IS NOT NULL
   AND (drops.item IN ('secretScroll','bladeNecklace','ancientRoyalCrown','whaleEye','keeperFang','keeperScale',
     'deepSeaRod','rainbowReel','blackKnightRod','blackKnightReel','blackKnightSpearTip')
    OR drops.item ~ '^(guardianRing([3-5][0-9]|60)|knightBelt([5-9]|10))$')
 ON CONFLICT(play_id) DO NOTHING;
 RETURN new;
END $function$;
