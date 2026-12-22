-- Post-migration smoke test for a PostgreSQL test database. The exception
-- subtransaction discards every fixture even if a runner commits the DO block.
do $test$
declare
  player text := 'ocean-test-'||gen_random_uuid()::text;
  play uuid := gen_random_uuid();
  failed_play uuid := gen_random_uuid();
  fish jsonb := '{"name":"번개참다랑어","kg":200.01,"cm":300,"score":23001,"price":123,"champion":true}'::jsonb;
  ticket jsonb := fish || '{"loc":"oceanLight","hero":"tester","bungman":true,"dark":{"v":2,"bungman":true,"context":{"loc":"oceanLight"}}}';
  profile jsonb := '{"active":"tester","crew":{"tester":{"xp":100000,"coins":0}},"trips":{}}';
  result jsonb := jsonb_build_object('completed',true,'abandoned',false,'count',5,'totalWeight',1000.05,
    'xp',16,'bookXp',1,'kingdomDrops',jsonb_build_array('oceanCompass'),
    'catches',jsonb_build_array(fish,fish,fish,(fish-'champion')||'{"mega":true}',(fish-'champion')||'{"ultra":true}'));
  saved jsonb;
  board jsonb;
  contest date := date '2000-01-01';
  date_kst timestamptz := contest::timestamp at time zone 'Asia/Seoul';
begin
  if (select count(distinct species) from public.baba_catalog where location='oceanLight')<>40
     or has_function_privilege('anon','public.baba_ocean_rank(text)','execute')
     or has_function_privilege('authenticated','public.baba_ocean_finish(text,bigint,jsonb,uuid,jsonb)','execute') then
    raise exception 'Incorrect catalog or grants';
  end if;
  set local role service_role;
  perform public.baba_rpg_start_with_boss(player,'ocean-test',0,
    jsonb_set(profile,array['trips',play::text],ticket),play,jsonb_build_object('catch',ticket),null);
  if not exists (select 1 from public.baba_game_plays_v3 where id=play and bungman_free) then
    raise exception 'Ocean event was charged';
  end if;
  profile := jsonb_set(profile,'{crew,tester,xp}','100016');
  begin
    perform public.baba_ocean_finish(player,1,profile,play,result);
    raise exception 'Early claim succeeded';
  exception when raise_exception then
    if sqlerrm<>'OCEAN_TOO_EARLY' then raise; end if;
  end;
  update public.baba_game_plays_v3 set started_at=started_at-interval '91 seconds' where id=play;
  begin
    perform public.baba_ocean_finish(player,1,profile,play,result||'{"totalWeight":1001}');
    raise exception 'Forged total succeeded';
  exception when raise_exception then
    if sqlerrm<>'INVALID_OCEAN_RESULT' then raise; end if;
  end;
  saved := public.baba_ocean_finish(player,1,profile,play,result);
  board := public.baba_ocean_rank(player);
  if saved is distinct from public.baba_ocean_finish(player,1,profile,play,result)
     or (saved->>'best')::numeric is distinct from 1000.05
     or (board->>'best')::numeric is distinct from 1000.05 or board->>'rank' is null
     or (select count(*) from public.baba_landed_fish where id=play)<>5
     or (select count(*) from public.baba_rpg_treasure_news
         where play_id=md5(play::text||'/kingdom/1')::uuid and item_id='oceanCompass')<>1 then
    raise exception 'Incorrect replay, leaderboard, journal or news';
  end if;

  ticket := (ticket - 'bungman') #- '{dark,bungman}';
  perform public.baba_rpg_start_with_boss(player,'ocean-test',2,
    jsonb_set(profile,array['trips',failed_play::text],ticket),failed_play,jsonb_build_object('catch',ticket),null);
  update public.baba_game_plays_v3 set started_at=started_at-interval '91 seconds' where id=failed_play;
  perform public.baba_ocean_finish(player,3,
    jsonb_set(jsonb_set(profile,'{crew,tester,coins}','999'),'{crew,tester,condition}','{"rod":98}'),
    failed_play,'{"completed":false,"abandoned":false,"count":4,"totalWeight":0,"xp":0,"bookXp":0,"catches":[],"championWear":2}');
  if exists (select from public.baba_landed_fish where id=failed_play)
     or not exists (select from public.baba_rpg_profiles where member_id=player and revision=4
       and state->'trips'='{}'::jsonb and state#>>'{crew,tester,coins}'='0' and state#>>'{crew,tester,condition,rod}'='98') then
    raise exception 'Incorrect failed run';
  end if;
  reset role;

  -- Synthetic ties, repeat entries and month edges for a fixture-only month.
  if exists (select from baba_raid.ocean_winners(contest)) then raise exception 'Test month occupied'; end if;
  insert into public.baba_game_plays_v3(id,member_id,nickname,location,species,weight_kg,length_cm,score,
    started_at,caught_at,ocean_catches,ocean_kg)
  select gen_random_uuid(),player||suffix,'ocean-test','oceanLight',fish->>'name',200.01,300,23001,
         date_kst+offset_kst-interval '90 seconds',date_kst+offset_kst,
         case when n=6 then (result->'catches')||fish else result->'catches' end,total
  from (values ('a',5,1200,interval '0 seconds'), ('a',5,1000,interval '30 seconds'),
               ('b',5,1100,interval '1 second'), ('c',6,1100,interval '2 seconds'),
               ('d',5,1100,interval '3 seconds'), ('e',5,1000,interval '4 seconds'),
               ('f',5,1000,interval '5 seconds'), ('g',5,9999,interval '31 days')) v(suffix,n,total,offset_kst);
  insert into public.baba_rank_closings(month_start) values(contest);
  insert into public.baba_rank_closings(month_start) values(contest) on conflict do nothing;
  if (select array_agg(right(member_id,1) order by place) from baba_raid.ocean_prizes
        where month_start=contest) is distinct from array['a','c','b','d','e']
    or (select array_agg((p.state->>'pendingCoins')::integer order by w.place)
        from baba_raid.ocean_prizes w join public.baba_rpg_profiles p using(member_id)
        where w.month_start=contest) is distinct from array[1000000,500000,300000,100000,50000] then
    raise exception 'Incorrect tie breaks, month boundaries or payments';
  end if;
  raise sqlstate 'ZX098' using message='Discard successful test fixtures';
exception when sqlstate 'ZX098' then null;
end
$test$;
