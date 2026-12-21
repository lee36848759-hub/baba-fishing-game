-- One paid outing, two races and two duels. Only the two fish are stored
-- in the catch journal, and only after the four-stage victory is settled.
set local lock_timeout = '4s';

do $harbor$
declare
  roster constant text[] := array[
    '물동이전갱이', '잔교농어', '동전비늘참돔', '닻줄감성돔', '선창다금바리',
    '밧줄곰치', '부표가시복', '모랫자루넙치', '흰물살부시리', '은비늘삼치',
    '쾌속날치', '깃발만새기', '향료선황다랑어', '원양참다랑어', '무역풍돛새치',
    '뱃머리황새치', '돛그늘쥐가오리', '망치머리귀상어', '길잡이고래상어', '귀향산갈치'
  ];
  location_check text;
  previous_sql text;
begin
  select pg_get_expr(conbin,conrelid) into strict location_check
    from pg_catalog.pg_constraint
   where conrelid='public.baba_game_plays_v3'::regclass
     and conname='baba_game_plays_v3_location_check' and contype='c';
  if strpos(location_check,quote_literal('tradeHarbor'))=0 then
    execute format(
      'alter table public.baba_game_plays_v3
         drop constraint baba_game_plays_v3_location_check,
         add constraint baba_game_plays_v3_location_check check ((%s) or location=''tradeHarbor'')',
      location_check);
  end if;

  -- The start RPC first inserts the primary row, then sets second_fish.
  -- Never accept a single-fish landing or a champion-only second fish.
  if not exists (select from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass and conname='baba_harbor_species_check') then
    execute format($check$
      alter table public.baba_game_plays_v3 add constraint baba_harbor_species_check check (
        location<>'tradeHarbor' or (
          (species=any(%1$L::text[])) is true and
          case when second_fish is null then caught_at is null
               else (second_fish->>'name'=any(%1$L::text[])) is true
                    and (second_fish @> '{"mega":true}' or second_fish @> '{"ultra":true}')
                    and not second_fish @> '{"boss":true}'
          end
        ))
    $check$,roster);
  end if;

  if not exists (select from public.baba_catalog where location='tradeHarbor') then
    previous_sql := rtrim(pg_get_viewdef('public.baba_catalog'::regclass,false),E'; \t\r\n');
    execute format(
      'create or replace view public.baba_catalog with (security_invoker=true) as
       %s union all select ''tradeHarbor''::text, unnest(%L::text[])',
       previous_sql,roster);
  end if;
  if cardinality(roster)<>20
     or (select count(*) from public.baba_catalog where location='tradeHarbor')<>20
     or (select count(distinct species) from public.baba_catalog where location='tradeHarbor')<>20
     or exists (select unnest(roster) except select species from public.baba_catalog where location='tradeHarbor') then
    raise exception 'Inconsistent tradeHarbor catalog';
  end if;
end $harbor$;

-- Enforce account-bound status even during a rollout with older clients.
-- Keep the belt eligible for normal market, grant and mail operations.
do $transfers$
declare
  relation regclass;
  item_column text;
  rule text;
begin
  for relation,item_column in
    select * from (values
      ('public.baba_market_listings'::regclass,'item'),
      ('public.baba_market_buy_requests'::regclass,'item'),
      ('public.baba_auction_lots'::regclass,'item'),
      ('public.baba_rpg_member_grants'::regclass,'item_id'),
      ('public.baba_mail_letters'::regclass,'items'),
      ('public.baba_mail_broadcasts'::regclass,'items')
    ) as routes(target,col)
  loop
    if not exists (select from pg_catalog.pg_constraint
                    where conrelid=relation and conname='baba_harbor_bound_items') then
      rule := case when item_column='items' then
        $mail$not (items @> '[{"id":"robinsonMap"}]' or items @> '[{"id":"robinsonCompass"}]')$mail$
      else format('%I not in (''robinsonMap'',''robinsonCompass'')',item_column) end;
      execute format('alter table %s add constraint baba_harbor_bound_items check (%s)',relation,rule);
    end if;
  end loop;
end $transfers$;

-- The active crew member carries the shared inventory. Compare the old
-- owner's bag to the new owner's so switching characters stays possible.
-- AFTER is intentional: a BEFORE INSERT guard would reject legitimate
-- INSERT ... ON CONFLICT DO UPDATE profile writes before seeing OLD.
create or replace function public.baba_protect_harbor_gifts()
returns trigger language plpgsql security invoker set search_path = ''
as $guard$
declare
  before_bag jsonb;
  after_bag jsonb := new.state->'crew'->(new.state->>'active')->'bag';
begin
  if tg_op='UPDATE' then
    before_bag := old.state->'crew'->(old.state->>'active')->'bag';
  end if;
  if (before_bag->'robinsonMap') is not distinct from (after_bag->'robinsonMap')
     and (before_bag->'robinsonCompass') is not distinct from (after_bag->'robinsonCompass') then
    return new;
  end if;

  -- baba_v3_land stamps the catch in this same commit, before replacing
  -- the profile. Require the active trip to have been consumed as well.
  if tg_op='UPDATE' and (after_bag @> '{"robinsonMap":1,"robinsonCompass":1}') is true
     and exists (
       select 1 from jsonb_each(old.state->'trips') as trip(k,v)
       join public.baba_game_plays_v3 p on p.id=trip.k::uuid
        where trip.v @> '{"loc":"tradeHarbor","harbor":{"stage":4}}'
          and p.location='tradeHarbor'
          and p.member_id=new.member_id and p.caught_at=statement_timestamp()
          and (new.state->'trips'->trip.k) is null
     ) then
    return new;
  end if;
  raise exception 'HARBOR_GIFTS_BOUND';
end $guard$;

revoke all on function public.baba_protect_harbor_gifts() from public, anon, authenticated;
create or replace trigger baba_protect_harbor_gifts
  after insert or update of state on public.baba_rpg_profiles
  for each row execute function public.baba_protect_harbor_gifts();
