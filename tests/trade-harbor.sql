-- Post-migration smoke test for a disposable test database. Roll back the
-- fixture block even if the caller auto-commits the DO statement.
do $test$
declare
  player text := 'harbor-test-'||gen_random_uuid()::text;
  play uuid := gen_random_uuid();
  ticket jsonb := '{"loc":"tradeHarbor","hero":"tester","name":"물동이전갱이",
    "champion":true,"doubleHit":true,"kg":32.5,"cm":152,"score":4770,
    "harbor":{"stage":1},
    "secondFish":{"name":"잔교농어","mega":true,"kg":120.5,"cm":303}}';
  profile jsonb := '{"active":"tester","crew":{"tester":{"bag":{}}},"trips":{}}';
  earned jsonb := '{"robinsonMap":1,"robinsonCompass":1}';
  won jsonb;
  saved jsonb;
  pending jsonb := profile || '{"harborGiftPending":true}'::jsonb;
  invalid jsonb;
  claim uuid := gen_random_uuid();
  item text;
begin
  set local role service_role;
  if (select count(distinct species) from public.baba_catalog where location='tradeHarbor')<>20 then
    raise exception 'Incorrect harbor roster';
  end if;
  begin
    perform public.baba_rpg_commit(player,'harbor-test',0,pending,'rpg',gen_random_uuid(),'{}');
    raise exception 'Pending claim forged on profile creation';
  exception when raise_exception then
    if sqlerrm<>'HARBOR_GIFTS_BOUND' then raise; end if;
  end;
  perform public.baba_rpg_commit(player,'harbor-test',0,
    jsonb_set(profile,array['trips',play::text],ticket),'start',play,jsonb_build_object('catch',ticket));
  if exists (select from public.baba_landed_fish where member_id=player) then
    raise exception 'Unlanded race fish counted';
  end if;
  begin
    update public.baba_game_plays_v3 set species='미스터 로빈슨' where id=play;
    raise exception 'Human registered in fish journal';
  exception when check_violation then null;
  end;
  begin
    update public.baba_game_plays_v3 set second_fish='{"name":"잔교농어","champion":true}' where id=play;
    raise exception 'Non-qualifying second fish accepted';
  exception when check_violation then null;
  end;
  won := jsonb_set(profile,'{crew,tester,bag}',earned);
  begin
    perform public.baba_rpg_commit(player,'harbor-test',1,won,'saveCatch',play,'{}');
    raise exception 'Stage 1 incorrectly granted ending items';
  exception when raise_exception then
    if sqlerrm<>'HARBOR_GIFTS_BOUND' then raise; end if;
  end;
  begin
    perform public.baba_rpg_commit(player,'harbor-test',1,pending,'saveCatch',play,'{}');
    raise exception 'Stage 1 incorrectly unlocked a claim';
  exception when raise_exception then
    if sqlerrm<>'HARBOR_GIFTS_BOUND' then raise; end if;
  end;
  perform public.baba_rpg_commit(player,'harbor-test',1,
    jsonb_set(profile,array['trips',play::text],jsonb_set(ticket,'{harbor,stage}','4')),
    'rpg',gen_random_uuid(),'{}');
  begin
    perform public.baba_rpg_commit(player,'harbor-test',2,pending,'rpg',gen_random_uuid(),'{}');
    raise exception 'Pending claim forged without landing';
  exception when raise_exception then
    if sqlerrm<>'HARBOR_GIFTS_BOUND' then raise; end if;
  end;
  -- The legacy settlement remains valid during rollout. Undo this attempt
  -- so the very same fixture can then exercise the two-step handoff.
  begin
    perform public.baba_rpg_commit(player,'harbor-test',2,won,'saveCatch',play,'{}');
    raise sqlstate 'ZX097' using message='Discard direct settlement';
  exception when sqlstate 'ZX097' then null;
  end;
  saved := public.baba_rpg_commit(player,'harbor-test',2,pending,'saveCatch',play,'{"ok":true}');
  if saved is distinct from public.baba_rpg_commit(player,'harbor-test',2,pending,'saveCatch',play,'{}')
     or not exists (select from public.baba_rpg_profiles where member_id=player and revision=3 and state=pending)
     or (select count(distinct species) from public.baba_landed_fish where member_id=player and location='tradeHarbor')<>2 then
    raise exception 'Paired landing, inventory or idempotent replay failed';
  end if;
  foreach invalid in array array[
    profile, won || '{"harborGiftPending":true}'::jsonb,
    won #- '{crew,tester,bag,robinsonCompass}', won #- '{crew,tester,bag,robinsonMap}',
    jsonb_set(won,'{crew,tester,bag,robinsonMap}','2')
  ] loop
    begin
      perform public.baba_rpg_commit(player,'harbor-test',3,invalid,'rpg',gen_random_uuid(),'{}');
      raise exception 'Invalid claim accepted';
    exception when raise_exception then
      if sqlerrm<>'HARBOR_GIFTS_BOUND' then raise; end if;
    end;
  end loop;
  -- The claim and the resulting inventory both follow the account.
  pending := jsonb_set(pending,'{active}','"other"');
  pending := jsonb_set(pending,'{crew,other}','{"bag":{}}');
  perform public.baba_rpg_commit(player,'harbor-test',3,pending,'rpg',gen_random_uuid(),'{}');
  won := jsonb_set(pending-'harborGiftPending','{crew,other,bag}',earned);
  saved := public.baba_rpg_commit(player,'harbor-test',4,won,'rpg',claim,'{}');
  if saved is distinct from public.baba_rpg_commit(player,'harbor-test',4,won,'rpg',claim,'{}')
     or not exists (select from public.baba_rpg_profiles where member_id=player and revision=5 and state=won) then
    raise exception 'Claim failed or replay changed the inventory';
  end if;
  begin
    perform public.baba_rpg_commit(player,'harbor-test',5,pending,'rpg',gen_random_uuid(),'{}');
    raise exception 'Claim reset after handoff';
  exception when raise_exception then
    if sqlerrm<>'HARBOR_GIFTS_BOUND' then raise; end if;
  end;
  won := jsonb_set(won,'{active}','"tester"');
  won := jsonb_set(jsonb_set(won,'{crew,other,bag}','{}'),'{crew,tester,bag}',earned);
  perform public.baba_rpg_commit(player,'harbor-test',5,won,'rpg',gen_random_uuid(),'{}');
  foreach item in array array['robinsonMap','robinsonCompass'] loop
    begin
      perform public.baba_rpg_commit(player,'harbor-test',6,won #- array['crew','tester','bag',item],
        'rpg',gen_random_uuid(),'{}');
      raise exception 'Deletion accepted for %',item;
    exception when raise_exception then
      if sqlerrm<>'HARBOR_GIFTS_BOUND' then raise; end if;
    end;
  end loop;
  raise sqlstate 'ZX098' using message='Discard successful test fixtures';
exception when sqlstate 'ZX098' then null;
end $test$;
