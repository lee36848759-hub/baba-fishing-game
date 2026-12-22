-- Post-migration test for an isolated database. Discard all test rows even if
-- the runner commits the DO block.
do $test$
declare
  player text := 'canal-test-' || gen_random_uuid();
  cast_id uuid := gen_random_uuid();
  boss_id uuid := gen_random_uuid();
  setting uuid := gen_random_uuid();
  profile jsonb := '{"active":"tester","crew":{"tester":{"coins":0}},"trips":{}}';
  fish jsonb := '{"loc":"knightCanal","hero":"tester","name":"회벽돌돔","kg":250.01,"cm":340,
    "mega":true,"bungman":true,"secondFish":{"name":"수문장문어","kg":310,"cm":460,"mega":true}}';
  boss jsonb := '{"loc":"knightCanal","hero":"tester","name":"거대 바다뱀","kg":8200,"cm":2100,
    "boss":true,"ultra":true}';
  drops text[] := array[
    'pearlNecklace_20_10_30_30','pearlNecklace_40_20_70_50',
    'ancientKnightRing_15_70_20_10_5','ancientKnightRing_35_130_40_20_15',
    'overlordHelm_20_15_70_10_1_20','overlordHelm_40_35_130_20_3_40'
  ];
  rejected text[] := array[
    'pearlNecklace_41_10_30_30','ancientKnightRing_35_131_40_20_15',
    'overlordHelm_40_35_130_20_4_40','pearlNecklace','serpentLeather','serpentBelt_20_15_15_10_2'
  ];
  saved jsonb;
  bad jsonb;
  check_name text;
begin
  if (select count(distinct species) from public.baba_catalog where location='knightCanal')<>31
     or has_table_privilege('anon','public.baba_catalog','select')
     or has_table_privilege('authenticated','public.baba_catalog','select')
     or not has_table_privilege('service_role','public.baba_catalog','select') then
    raise exception 'Incorrect canal catalog or grants';
  end if;

  -- Reject foreign species and bosses in either slot of a double catch.
  for bad in select unnest(array[
    (fish-'secondFish') || '{"name":"우럭"}', fish || '{"secondFish":{}}',
    fish || jsonb_build_object('secondFish',boss), boss || jsonb_build_object('secondFish',fish-'secondFish')
  ]) loop
    begin
      perform public.baba_rpg_start_with_boss(player,'canal-test',0,
        jsonb_set(profile,array['trips',cast_id::text],bad),cast_id,jsonb_build_object('catch',bad),null);
      raise exception 'Invalid canal catch accepted';
    exception when check_violation then
      get stacked diagnostics check_name = constraint_name;
      if check_name<>'baba_knight_canal_species_check' then raise; end if;
    end;
  end loop;

  perform public.baba_rpg_start_with_boss(player,'canal-test',0,
    jsonb_set(profile,array['trips',cast_id::text],fish),cast_id,jsonb_build_object('catch',fish),null);
  saved := public.baba_rpg_commit(player,'canal-test',1,profile,'saveCatch',cast_id,
    jsonb_build_object('kingdomDrops',drops||rejected));
  if saved is distinct from public.baba_rpg_commit(player,'canal-test',1,profile,'saveCatch',cast_id,'{}')
     or not exists (select from public.baba_game_plays_v3 where id=cast_id and bungman_free)
     or (select count(*) from public.baba_landed_fish where id=cast_id)<>2
     or (select array_agg(item_id order by seq) from generate_series(1,cardinality(drops||rejected)) seq
           join public.baba_rpg_treasure_news on play_id=md5(cast_id::text||'/kingdom/'||seq::text)::uuid)
          is distinct from drops then
    raise exception 'Bungman, replay, double catch or rolled drop news failed';
  end if;

  -- Earlier journal entries must not consume today's cast allowance.
  insert into public.baba_game_plays_v3
    (id,member_id,nickname,location,species,weight_kg,length_cm,score,started_at,caught_at)
  select gen_random_uuid(),player,'canal-test',location,species,250,340,28400,
    now()-interval '2 days 1 minute',now()-interval '2 days'
    from public.baba_catalog where location='knightCanal'
      and species not in ('거대 바다뱀','회벽돌돔','수문장문어');
  if exists (select from public.baba_masters where member_id=player and location='knightCanal') then
    raise exception 'Master awarded before boss';
  end if;

  insert into public.baba_admin_boss_encounters(member_id,location,species,remaining,setting_id,admin_id)
    values(player,'knightCanal','거대 바다뱀',1,setting,'canal-test');
  perform public.baba_rpg_start_with_boss(player,'canal-test',2,
    jsonb_set(profile,array['trips',boss_id::text],boss),boss_id,jsonb_build_object('catch',boss),setting);
  perform public.baba_rpg_commit(player,'canal-test',3,profile,'saveCatch',boss_id,'{}');
  if exists (select from public.baba_admin_boss_encounters where setting_id=setting)
     or not exists (select from public.baba_masters where member_id=player and location='knightCanal') then
    raise exception 'Guaranteed boss or master completion failed';
  end if;
  raise sqlstate 'ZX098' using message='Discard successful test fixtures';
exception when sqlstate 'ZX098' then null;
end $test$;

-- The auction board lists a family, but the buyer receives the original roll.
do $market_test$
declare
  buyer_id text := 'canal-buyer-' || gen_random_uuid();
  seller_id text := 'canal-seller-' || gen_random_uuid();
  stock text[] := array['serpentBelt_40_28_29_16_4','pearlNecklace_24_12_58_37',
    'ancientKnightRing_28_124_22_17_9','overlordHelm_29_19_99_18_2_38'];
  bad_stock text[] := array['lab_serpentBelt_40_28_29_16_4','forge1_serpentBelt_40_28_29_16_4',
    'serpentBelt_41_28_29_16_4','pearlNecklace_24_12_58_37'];
  initial jsonb := '{"active":"tester","crew":{"tester":{"coins":1000,"bag":{}}}}';
  buyer_state jsonb;
  seller_state jsonb;
  want text;
  exact text;
  bad text;
  request_id uuid;
  rev bigint;
  page jsonb;
begin
  insert into public.baba_rpg_profiles(member_id,revision,state)
    values(buyer_id,0,initial),(seller_id,0,jsonb_set(initial,'{crew,tester,bag}',
      (select jsonb_object_agg(id,1) from unnest(stock||bad_stock) id)));
  foreach exact in array stock loop
    want := 'want_'||split_part(exact,'_',1);
    select revision,state into rev,buyer_state from public.baba_rpg_profiles where member_id=buyer_id;
    perform public.baba_market_request_trade(buyer_id,'buyer',rev,buyer_state,'request',
      gen_random_uuid(),null,want,want,1,25);
    select id into strict request_id from public.baba_market_buy_requests where buyer=buyer_id;
    select revision,state into rev,seller_state from public.baba_rpg_profiles where member_id=seller_id;
    if exact=stock[1] then
      foreach bad in array bad_stock loop
        begin
          perform public.baba_market_request_trade(seller_id,'seller',rev,seller_state,'fulfill',
            gen_random_uuid(),request_id,bad,want,null,null);
          raise exception 'Accepted wrong family, enhanced copy or invalid roll';
        exception when raise_exception then
          if sqlerrm<>'요청한 물품과 등급을 확인해 주세요.' then raise; end if;
        end;
      end loop;
    end if;
    perform public.baba_market_request_trade(seller_id,'seller',rev,seller_state,'fulfill',
      gen_random_uuid(),request_id,exact,want,null,null);
    if not exists (select from public.baba_rpg_profiles where member_id=buyer_id
         and state#>>array['crew','tester','bag',exact]='1')
       or not exists (select from public.baba_market_buy_notices where listing_id=request_id and item=exact) then
      raise exception 'Roll changed during transfer';
    end if;
  end loop;
  insert into public.baba_market_listings(id,seller,seller_name,item,qty,price)
    select gen_random_uuid(),seller_id,'seller',id,1,25 from unnest(
      array[stock[1],'lab_'||stock[2],'forge7_lab_'||stock[3],stock[4]]) id;
  page := public.baba_market_board(seller_id,'sale','acc','{}','{}',0);
  if (select count(*) from jsonb_array_elements(page->'listings') l
        where l->>'item' in (stock[1],'lab_'||stock[2],'forge7_lab_'||stock[3]))<>3
     or page->'listings' @> jsonb_build_array(jsonb_build_object('item',stock[4])) then
    raise exception 'Incorrect canal accessory category';
  end if;
  raise sqlstate 'ZX098' using message='Discard successful test fixtures';
exception when sqlstate 'ZX098' then null;
end $market_test$;
