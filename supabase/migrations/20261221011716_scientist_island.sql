-- The boss is entry 000. Include the sixty experiments in both discovery
-- and completion without touching prior catches or other point rosters.
set local lock_timeout = '4s';

do $scientist$
declare
  roster constant text[] := array[
    '포식왕 모비돈',
    '톱날철갑상어', '망치날개상어', '붉은돛백상어', '쌍꼬리청상어', '가시턱뱀상어',
    '등불악상어', '낫꼬리망치상어', '황금비늘톱상어', '전격이빨상어', '칠성갑옷상어',
    '망치머리곰치', '톱코전격장어', '붉은날개곰치', '철갑독장어', '쌍머리심해곰치',
    '등불이빨장어', '칼날꼬리곰치', '가시복뱀장어', '창턱바다장어', '검은돛곰치',
    '백상턱가오리', '쌍독침가오리', '망치눈전기가오리', '톱날날개가오리', '철갑방패가오리',
    '등불심해가오리', '창코독가오리', '붉은가시가오리', '갈퀴꼬리가오리', '사익비행가오리',
    '톱코참다랑어', '철갑황새치', '쌍돛청새치', '백상턱다랑어', '망치머리돛새치',
    '전격창새치', '가시등참다랑어', '사익황다랑어', '낫꼬리흑새치', '붉은이빨새치',
    '망치머리가시복', '톱날독복', '철갑돌돔', '백상턱참돔', '등불가시복',
    '날개독가시돔', '쌍꼬리황금복', '전격돌돔', '창코갑옷복', '붉은돛강담돔',
    '삼두심해아귀', '칠성흡혈아귀', '쌍등불악귀어', '철갑송곳니어', '망치눈유령어',
    '톱날심해룡', '전격등불아귀', '사안괴물곰치', '삼중턱악마어', '백골갑옷산갈치'
  ];
  previous_sql text;
  location_check text;
  original_trade text;
  old_pattern constant text := '^want_(rod|reel|fusionRod|fusionReel|crystalRod|crystalReel)_[SABC]$';
  new_pattern constant text := '^want_(rod|reel|fusionRod|fusionReel|crystalRod|crystalReel|mobidonReel)_[SABC]$';
begin
  select pg_get_expr(conbin,conrelid) into strict location_check
    from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass
      and conname='baba_game_plays_v3_location_check' and contype='c';
  if strpos(location_check,quote_literal('scientistIsland'))=0 then
    execute format(
      'alter table public.baba_game_plays_v3
       drop constraint baba_game_plays_v3_location_check,
       add constraint baba_game_plays_v3_location_check check ((%s) or location=''scientistIsland'')',
       location_check);
  end if;

  -- The start RPC inserts the primary fish first, then appends the second.
  -- A paired catch can consist only of two non-boss specimens.
  if not exists (select from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass and conname='baba_scientist_species_check') then
    execute format(
      'alter table public.baba_game_plays_v3 add constraint baba_scientist_species_check check (
         location<>''scientistIsland'' or (
           (species=any(%1$L::text[])) is true and
           (second_fish is null or (species<>%2$L and (second_fish->>''name''=any(%3$L::text[])) is true))
         ))',roster,roster[1],roster[2:61]);
  end if;

  if not exists (select from public.baba_catalog where location='scientistIsland') then
    previous_sql := rtrim(pg_get_viewdef('public.baba_catalog'::regclass,false),E'; \t\r\n');
    execute format(
      'create or replace view public.baba_catalog with (security_invoker=true) as
       %s union all select ''scientistIsland''::text, unnest(%L::text[])',
       previous_sql,roster);
  end if;
  if cardinality(roster)<>61
     or (select count(*) from public.baba_catalog where location='scientistIsland')<>61
     or (select count(distinct species) from public.baba_catalog where location='scientistIsland')<>61
     or exists (select unnest(roster) except select species from public.baba_catalog where location='scientistIsland') then
    raise exception 'Inconsistent scientistIsland catalog';
  end if;

  -- Preserve the exact server-validated grade matching and all grants.
  original_trade := pg_get_functiondef('public.baba_market_request_trade(text,text,bigint,jsonb,text,uuid,uuid,text,text,bigint,bigint)'::regprocedure);
  if strpos(original_trade,old_pattern)>0 then
    execute replace(original_trade,old_pattern,new_pattern);
  elsif strpos(original_trade,new_pattern)=0 then
    raise exception 'Unexpected market request validation rule';
  end if;
end $scientist$;
