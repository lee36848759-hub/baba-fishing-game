-- The boss is entry 000. Include the sixty volcanic species in both discovery
-- and completion without touching prior catches or other point rosters.
set local lock_timeout = '4s';

do $volcano$
declare
  roster constant text[] := array[
    '화산왕 이그니온',
    '불여울흉상어', '모루귀상어', '홍옥뱀상어', '불채찍환도상어', '흑요톱상어',
    '불별고래상어', '열풍청상아리', '잿불백상아리', '석류표범상어', '화구마귀상어',
    '불낫황다랑어', '화염돛새치', '적검황새치', '불방패갈전갱이', '불화살꼬치삼치',
    '노을만새기', '홍련녹새치', '화산개이빨다랑어', '불띠가다랑어', '홍관수탉고기',
    '불꽃쏠배감펭', '불왕관대왕바리', '화로참돔', '노을줄퉁돔', '동백나비고기',
    '숯불쥐치', '산호불비늘돔', '석류혹놀래기', '불밤송이가시복', '불부채제비활치',
    '심홍대왕곰치', '홍비단리본장어', '불침동갈치', '적동갈치', '불뿔용곰치',
    '벼락불전기가오리', '홍익매가오리', '화산쥐가오리', '노을부채가오리', '용골가래상어',
    '분화구대왕오징어', '홍귀덤보문어', '노을갑오징어', '불나선앵무조개', '홍련고리문어',
    '비단불흰꼴뚜기', '화산닭새우', '불망치갯가재', '흑요투구게', '홍갑왕게',
    '불씨초롱아귀', '용암독사고기', '불점샛비늘치', '홍우산긴팔오징어', '홍련주름상어',
    '불도끼고기', '적갑성대', '불송곳은상어', '용암띠산갈치', '태고의 홍옥실러캔스'
  ];
  previous_sql text;
  location_check text;
  original_trade text;
  old_pattern constant text := '^want_(rod|reel|fusionRod|fusionReel|crystalRod|crystalReel|mobidonReel)_[SABC]$';
  new_pattern constant text := '^want_(rod|reel|fusionRod|fusionReel|crystalRod|crystalReel|mobidonReel|obsidianRod)_[SABC]$';
begin
  select pg_get_expr(conbin,conrelid) into strict location_check
    from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass
      and conname='baba_game_plays_v3_location_check' and contype='c';
  if strpos(location_check,quote_literal('volcanoIsland'))=0 then
    execute format(
      'alter table public.baba_game_plays_v3
       drop constraint baba_game_plays_v3_location_check,
       add constraint baba_game_plays_v3_location_check check ((%s) or location=''volcanoIsland'')',
       location_check);
  end if;

  -- The start RPC inserts the primary fish first, then appends the second.
  -- A paired catch can consist only of two non-boss specimens.
  if not exists (select from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass and conname='baba_volcano_species_check') then
    execute format(
      'alter table public.baba_game_plays_v3 add constraint baba_volcano_species_check check (
         location<>''volcanoIsland'' or (
           (species=any(%1$L::text[])) is true and
           (second_fish is null or (species<>%2$L and (second_fish->>''name''=any(%3$L::text[])) is true))
         ))',roster,roster[1],roster[2:61]);
  end if;

  if not exists (select from public.baba_catalog where location='volcanoIsland') then
    previous_sql := rtrim(pg_get_viewdef('public.baba_catalog'::regclass,false),E'; \t\r\n');
    execute format(
      'create or replace view public.baba_catalog with (security_invoker=true) as
       %s union all select ''volcanoIsland''::text, unnest(%L::text[])',
       previous_sql,roster);
  end if;
  if cardinality(roster)<>61
     or (select count(*) from public.baba_catalog where location='volcanoIsland')<>61
     or (select count(distinct species) from public.baba_catalog where location='volcanoIsland')<>61
     or exists (select unnest(roster) except select species from public.baba_catalog where location='volcanoIsland') then
    raise exception 'Inconsistent volcanoIsland catalog';
  end if;

  -- Preserve the exact server-validated grade matching and all grants.
  original_trade := pg_get_functiondef('public.baba_market_request_trade(text,text,bigint,jsonb,text,uuid,uuid,text,text,bigint,bigint)'::regprocedure);
  if strpos(original_trade,old_pattern)>0 then
    execute replace(original_trade,old_pattern,new_pattern);
  elsif strpos(original_trade,new_pattern)=0 then
    raise exception 'Unexpected market request validation rule';
  end if;
end $volcano$;
