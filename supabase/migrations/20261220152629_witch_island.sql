-- 마녀의 섬. Keep canonical species names for ranking. The dream has its own
-- location so it fills only this point's journal, even on a paired landing.
set local lock_timeout = '4s';

do $witch$
declare
  roster constant text[] := array[
    '대왕뱀장어', '대왕돌돔', '대왕돗돔', '크라켄', '폭풍돛새치',
    '스킬라', '글라우코스', '심연의 장갑상어', '왕좌의 백철갑상어', '등대지기 대왕곰치',
    '성문지기 백각일각고래', '몽환섬지기', '검은 해마', '해적선장', '유리 고래',
    '라울', '뮤즈', '범고래', '흰긴수염고래'
  ];
  previous_sql text;
  location_check text;
begin
  select pg_get_expr(conbin,conrelid) into strict location_check from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass
      and conname='baba_game_plays_v3_location_check' and contype='c';
  if strpos(location_check,quote_literal('witchIsland'))=0 then
    execute format(
      'alter table public.baba_game_plays_v3
       drop constraint baba_game_plays_v3_location_check,
       add constraint baba_game_plays_v3_location_check check ((%s) or location=''witchIsland'')',
       location_check);
  end if;

  -- The start RPC inserts the first fish and then sets second_fish.
  if not exists (select from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass and conname='baba_witch_boss_check') then
    execute format(
      'alter table public.baba_game_plays_v3 add constraint baba_witch_boss_check check (
         location<>''witchIsland'' or (
           species=any(%1$L::text[]) and
           (second_fish is null or (second_fish->>''name''=any(%1$L::text[])) is true)
         ))',roster);
  end if;

  if not exists (select from public.baba_catalog where location='witchIsland') then
    previous_sql := rtrim(pg_get_viewdef('public.baba_catalog'::regclass,false),E'; \t\r\n');
    execute format(
      'create or replace view public.baba_catalog with (security_invoker=true) as
       %s union all select ''witchIsland''::text, unnest(%L::text[])',
       previous_sql,roster);
  end if;
  if (select count(*) from public.baba_catalog where location='witchIsland') <> 19
     or exists (select unnest(roster) except select species from public.baba_catalog where location='witchIsland')
     or exists (select unnest(roster) except select species from public.baba_catalog where location<>'witchIsland') then
    raise exception 'Inconsistent witchIsland catalog';
  end if;
end $witch$;
