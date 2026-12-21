-- The account earns a claim at the first verified victory. Robinson exchanges
-- the claim for both bound items together, even after a character switch.
-- The existing AFTER trigger and the six transfer constraints stay in place.
create or replace function public.baba_protect_harbor_gifts()
returns trigger language plpgsql security invoker set search_path = ''
as $guard$
declare
  before_bag jsonb;
  after_bag jsonb := new.state->'crew'->(new.state->>'active')->'bag';
  before_pending jsonb;
  after_pending jsonb := new.state->'harborGiftPending';
  grants_pair boolean;
begin
  if tg_op='UPDATE' then
    before_bag := old.state->'crew'->(old.state->>'active')->'bag';
    before_pending := old.state->'harborGiftPending';
  end if;
  if before_pending is not distinct from after_pending
     and (before_bag->'robinsonMap') is not distinct from (after_bag->'robinsonMap')
     and (before_bag->'robinsonCompass') is not distinct from (after_bag->'robinsonCompass') then
    return new;
  end if;

  -- Once the pair is owned, its counts cannot change and no claim can recur.
  if tg_op<>'UPDATE' or before_bag ?| array['robinsonMap','robinsonCompass'] then
    raise exception 'HARBOR_GIFTS_BOUND';
  end if;
  grants_pair := after_pending is null and
                 (after_bag @> '{"robinsonMap":1,"robinsonCompass":1}') is true;
  if before_pending='true'::jsonb and grants_pair then
    return new;
  end if;

  -- While rolling out the new client, the previous server can still issue
  -- the pair directly, but only in the very same verified landing commit.
  if before_pending is null and
     (grants_pair or (after_pending='true'::jsonb
                      and not (after_bag ?| array['robinsonMap','robinsonCompass'])))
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
