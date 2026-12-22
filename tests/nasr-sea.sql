-- Isolated post-migration regression test. Successful fixtures are rolled back.
do $test$
declare
  player text := 'nasr-test-' || gen_random_uuid();
  cast_id uuid := gen_random_uuid();
  boss_id uuid := gen_random_uuid();
  setting uuid := gen_random_uuid();
  profile jsonb := '{"active":"tester","crew":{"tester":{"coins":0}},"trips":{}}';
  fish jsonb := '{"loc":"nasrSea","hero":"tester","name":"맞바람날치","kg":18.37,"cm":153,
    "champion":true,"bungman":true,"secondFish":{"name":"잔불긴턱아귀","kg":310,"cm":357,"champion":true}}';
  boss jsonb := '{"loc":"nasrSea","hero":"tester","name":"심해의 폭군 자하크","kg":184320,"cm":8000,
    "boss":true,"ultra":true,"zahhak":true}';
  saved jsonb;
  bad jsonb;
  check_name text;
begin
  if (select count(distinct species) from public.baba_catalog where location='nasrSea')<>51
     or (select count(distinct species) from public.baba_catalog where location='knightCanal')<>31
     or has_table_privilege('anon','public.baba_catalog','select')
     or has_table_privilege('authenticated','public.baba_catalog','select')
     or not has_table_privilege('service_role','public.baba_catalog','select') then
    raise exception 'Incorrect Nasr catalog or grants';
  end if;

  for bad in select unnest(array[
    (fish-'secondFish') || '{"name":"우럭"}', fish || '{"secondFish":{}}',
    fish || '{"secondFish":{"name":"우럭"}}', fish || jsonb_build_object('secondFish',boss),
    boss || jsonb_build_object('secondFish',fish-'secondFish'),
    boss || '{"cm":4799}', boss || '{"cm":8001}'
  ]) loop
    begin
      perform public.baba_rpg_start_with_boss(player,'nasr-test',0,
        jsonb_set(profile,array['trips',cast_id::text],bad),cast_id,jsonb_build_object('catch',bad),null);
      raise exception 'Invalid Nasr catch accepted';
    exception when check_violation then
      get stacked diagnostics check_name = constraint_name;
      if check_name<>'baba_nasr_sea_species_check' then raise; end if;
    end;
  end loop;

  perform public.baba_rpg_start_with_boss(player,'nasr-test',0,
    jsonb_set(profile,array['trips',cast_id::text],fish),cast_id,jsonb_build_object('catch',fish),null);
  saved := public.baba_rpg_commit(player,'nasr-test',1,profile,'saveCatch',cast_id,'{}');
  if saved is distinct from public.baba_rpg_commit(player,'nasr-test',1,profile,'saveCatch',cast_id,'{}')
     or not exists (select from public.baba_game_plays_v3 where id=cast_id and bungman_free)
     or (select count(*) from public.baba_landed_fish where id=cast_id)<>2 then
    raise exception 'Bungman, replay or double catch failed';
  end if;

  insert into public.baba_game_plays_v3
    (id,member_id,nickname,location,species,weight_kg,length_cm,score,started_at,caught_at)
  select gen_random_uuid(),player,'nasr-test',location,species,250,340,28400,
    now()-interval '2 days 1 minute',now()-interval '2 days'
    from public.baba_catalog where location='nasrSea'
      and species not in (boss->>'name',fish->>'name',fish->'secondFish'->>'name');
  insert into public.baba_admin_boss_encounters(member_id,location,species,remaining,setting_id,admin_id)
    values(player,'nasrSea',boss->>'name',1,setting,'nasr-test');
  perform public.baba_rpg_start_with_boss(player,'nasr-test',2,
    jsonb_set(profile,array['trips',boss_id::text],boss),boss_id,jsonb_build_object('catch',boss),setting);
  if exists (select from public.baba_masters where member_id=player and location='nasrSea') then
    raise exception 'Master awarded before landing Zahhak';
  end if;
  perform public.baba_rpg_commit(player,'nasr-test',3,profile,'saveCatch',boss_id,'{}');
  if exists (select from public.baba_admin_boss_encounters where setting_id=setting)
     or not exists (select from public.baba_masters where member_id=player and location='nasrSea')
     or not exists (select from public.baba_game_plays_v3 where id=boss_id
         and caught_at is not null and length_cm=8000 and weight_kg=184320 and score=18512000)
     or exists (select from public.baba_rpg_treasure_news where play_id in (cast_id,boss_id)) then
    raise exception 'Guaranteed boss, master, 80 m record or no-drop check failed';
  end if;
  raise sqlstate 'ZX098' using message='Discard successful test fixtures';
exception when sqlstate 'ZX098' then null;
end $test$;

-- Evaluate the actual policies without sending letters or issuing grants.
do $bound$
declare
  relation regclass;
  rule text;
  item text;
  allowed boolean;
begin
  foreach relation in array array[
    'public.baba_market_listings'::regclass,'public.baba_market_buy_requests'::regclass,
    'public.baba_auction_lots'::regclass,'public.baba_rpg_member_grants'::regclass,
    'public.baba_mail_letters'::regclass,'public.baba_mail_broadcasts'::regclass
  ] loop
    select pg_get_expr(conbin,conrelid) into strict rule from pg_catalog.pg_constraint
      where conrelid=relation and conname='baba_nasr_bound_necklace';
    foreach item in array array['ruby','nasrNecklace','forge7_nasrNecklace','lab_nasrNecklace','forge1_lab_nasrNecklace'] loop
      execute format('select (%s) from (select $1 as item,$1 as item_id,$2 as items) example',rule) into allowed
        using item,jsonb_build_array(jsonb_build_object('id','ruby'),jsonb_build_object('id',item));
      if allowed is distinct from (item='ruby') then
        raise exception 'Unexpected Nasr gift rule on % for %',relation,item;
      end if;
    end loop;
  end loop;
end $bound$;
