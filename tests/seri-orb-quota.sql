-- Post-migration quota test. No actual player, sequence increment or committed reset.
do $test$
declare
  player text := 'orb-test-' || gen_random_uuid()::text;
  wearer text := player || '-worn';
  off_state jsonb := '{"active":"a","crew":{"a":{"slots":[null,"other"]},"b":{"slots":["seriOrb"]}}}';
  on_state jsonb := jsonb_set(off_state,'{active}','"b"');
  removed timestamptz;
  stamp timestamptz;
  reset_time timestamptz;
  after_reset timestamptz;
begin
  if has_function_privilege('anon','public.baba_rpg_daily_limit(text,timestamptz)','execute')
     or has_function_privilege('authenticated','public.baba_rpg_daily_limit(text,timestamptz)','execute') then
    raise exception 'Daily limit must remain service-only';
  end if;
  set local role service_role;
  if public.baba_rpg_daily_limit(player,clock_timestamp()) is distinct from 20 then
    raise exception 'Incorrect base allowance';
  end if;
  insert into public.baba_rpg_member_names(member_id,nickname) values (player,'orb-test');
  insert into public.baba_rpg_profiles(member_id,revision,state)
  values (player,1,off_state || jsonb_build_object('seriOrbRemovedAt',clock_timestamp())),
         (wearer,1,on_state);
  if public.baba_rpg_daily_limit(player,clock_timestamp()) is distinct from 20
     or public.baba_rpg_daily_limit(wearer,clock_timestamp()) is distinct from 25 then
    raise exception 'Unexpected inactive slot or inserted removal credit';
  end if;
  update public.baba_rpg_profiles set state=on_state where member_id=player;
  if public.baba_rpg_daily_limit(player,clock_timestamp()) is distinct from 25 then
    raise exception 'Equipping must add five trips';
  end if;
  update public.baba_rpg_profiles set state=jsonb_set(on_state,'{crew,b,slots}','["other"]') where member_id=player
    returning (state->>'seriOrbRemovedAt')::timestamptz into removed;
  if removed is null or public.baba_rpg_daily_limit(player,clock_timestamp()) is distinct from 25 then
    raise exception 'Unequipping must retain the current allowance';
  end if;
  update public.baba_rpg_profiles set state=jsonb_set(on_state,'{crew,b,slots}','["seriOrb","seriOrb"]') where member_id=player;
  if public.baba_rpg_daily_limit(player,clock_timestamp()) is distinct from 25 then
    raise exception 'Equipping twice or duplicate slots must not stack';
  end if;
  update public.baba_rpg_profiles set state=off_state where member_id=player
    returning (state->>'seriOrbRemovedAt')::timestamptz into removed;
  update public.baba_rpg_profiles set state=off_state || '{"seriOrbRemovedAt":"infinity"}' where member_id=player;
  update public.baba_rpg_profiles set state=off_state where member_id=player;
  stamp := clock_timestamp();
  if removed is null or (select (state->>'seriOrbRemovedAt')::timestamptz from public.baba_rpg_profiles
      where member_id=player) is distinct from removed
     or public.baba_rpg_daily_limit(player,stamp) is distinct from 25 then
    raise exception 'Hero swap or stale profile write lost the server timestamp';
  end if;
  if public.baba_rpg_daily_limit(player,stamp + interval '2 days') is distinct from 20
     or public.baba_rpg_daily_limit(wearer,stamp + interval '2 days') is distinct from 25 then
    raise exception 'Incorrect scheduled reset';
  end if;

  reset_time := stamp + interval '1 microsecond';
  after_reset := reset_time + interval '1 microsecond';
  insert into public.baba_game_quota_resets(request_id,generation,play_date,admin_member_id,reset_at)
    overriding system value values(gen_random_uuid(),-1,(reset_time at time zone 'Asia/Seoul')::date,'orb-test',reset_time);
  if public.baba_rpg_daily_limit(player,reset_time) is distinct from 20
     or public.baba_rpg_daily_limit(wearer,reset_time) is distinct from 25 then
    raise exception 'Incorrect manual reset';
  end if;
  insert into public.baba_rpg_member_grants(request_id,admin_id,member_id,grant_day,trips,coins,granted_at,publish_news)
  select gen_random_uuid(),'orb-test',player,(t at time zone 'Asia/Seoul')::date,trips,0,t,false
  from (values (stamp,3),(reset_time,2),(after_reset,4)) as grants(t,trips);
  if public.baba_rpg_daily_limit(player,stamp) is distinct from 28
     or public.baba_rpg_daily_limit(player,reset_time) is distinct from 20
     or public.baba_rpg_daily_limit(player,after_reset) is distinct from 24 then
    raise exception 'Grant boundaries or orb addition changed';
  end if;
  update public.baba_rpg_profiles set state=on_state where member_id=player;
  if public.baba_rpg_daily_limit(player,clock_timestamp()) is distinct from 29 then
    raise exception 'Re-equipping in the next round must add five to existing grants';
  end if;
  raise sqlstate 'ZX098' using message='Discard successful test fixtures';
exception when sqlstate 'ZX098' then null;
end $test$;
