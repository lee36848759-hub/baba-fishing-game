-- Post-migration smoke test. Discard fixtures even when the runner commits.
do $test$
declare
  player text := 'witch-test-'||gen_random_uuid()::text;
  play uuid := gen_random_uuid();
  ticket jsonb := '{"loc":"witchIsland","hero":"tester","name":"라울","boss":true,
    "doubleHit":true,"kg":425.7,"cm":410,"score":46670,
    "secondFish":{"name":"뮤즈","boss":true,"kg":390.3,"cm":409}}';
  profile jsonb := '{"active":"tester","crew":{"tester":{"bag":{}}},"trips":{}}';
  saved jsonb;
  journal jsonb;
  season date := date_trunc('month',statement_timestamp() at time zone 'Asia/Seoul')::date;
begin
  set local role service_role;
  if (select count(distinct species) from public.baba_catalog where location='witchIsland')<>19
     or exists (select from public.baba_catalog where location='witchIsland' and species='포세이돈') then
    raise exception 'Unexpected witch island roster';
  end if;
  perform public.baba_rpg_start_with_boss(player,'witch-test',0,
    jsonb_set(profile,array['trips',play::text],ticket),play,jsonb_build_object('catch',ticket),null);
  if exists (select from public.baba_landed_fish where member_id=player) then
    raise exception 'Unlanded bosses counted';
  end if;
  begin
    update public.baba_game_plays_v3 set species='포세이돈' where id=play;
    raise exception 'Poseidon accepted';
  exception when check_violation then null;
  end;
  begin
    update public.baba_game_plays_v3 set second_fish='{"name":"붕어"}' where id=play;
    raise exception 'Regular fish accepted';
  exception when check_violation then null;
  end;
  profile := jsonb_set(profile,'{crew,tester,bag}','{"soulEssence":2,"witchFragment":1}');
  saved := public.baba_rpg_commit(player,'witch-test',1,profile,'saveCatch',play,'{"ok":true}');
  if saved is distinct from public.baba_rpg_commit(player,'witch-test',1,profile,'saveCatch',play,'{}')
     or not exists (select from public.baba_rpg_profiles where member_id=player and revision=2 and state=profile)
     or (select count(distinct species) from public.baba_landed_fish where member_id=player
         and location='witchIsland' and species in ('라울','뮤즈'))<>2 then
    raise exception 'Paired landing, save or idempotent replay failed';
  end if;
  insert into public.baba_game_plays_v3(id,member_id,nickname,location,species,weight_kg,length_cm,score,started_at,caught_at)
  select gen_random_uuid(),player,'witch-test',location,species,125.25,320,15725,
         statement_timestamp()-interval '30 seconds',statement_timestamp()
  from public.baba_catalog where location='witchIsland' and species not in ('라울','뮤즈');
  journal := public.baba_journal(player);
  if journal->'badges' is distinct from '["witchIsland"]'::jsonb
     or jsonb_array_length(journal->'caught') is distinct from 19
     or jsonb_array_length(public.baba_v3_rank(player,season,'뮤즈')->'mine') is distinct from 19 then
    raise exception 'Incorrect island badge, journal or rank';
  end if;
  raise sqlstate 'ZX098' using message='Discard successful test fixtures';
exception when sqlstate 'ZX098' then null;
end $test$;
