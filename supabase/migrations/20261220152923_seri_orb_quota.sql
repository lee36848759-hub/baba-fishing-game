-- 세리의 구슬. One account bonus per trip window, shared by all heroes.
set local lock_timeout = '4s';

create or replace function baba_raid.wears_seri_orb(profile jsonb)
returns boolean language sql immutable set search_path = pg_catalog as $$
  select coalesce((profile #> array['crew',profile->>'active','slots']) @> '["seriOrb"]'::jsonb, false)
$$;
revoke all on function baba_raid.wears_seri_orb(jsonb) from public, anon, authenticated;
grant execute on function baba_raid.wears_seri_orb(jsonb) to service_role;

-- Record removal on the server, including preset swaps and active hero changes.
-- Profile writers can replace the whole JSON document. Keep this field under
-- database control even if the incoming document omits it or carries stale data.
create or replace function baba_raid.track_seri_orb()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if tg_op='INSERT' then
    if new.state ? 'seriOrbRemovedAt' then
      new.state := new.state - 'seriOrbRemovedAt';
    end if;
  elsif baba_raid.wears_seri_orb(old.state) and not baba_raid.wears_seri_orb(new.state) then
    new.state := jsonb_set(new.state,'{seriOrbRemovedAt}',to_jsonb(clock_timestamp()));
  elsif new.state->'seriOrbRemovedAt' is distinct from old.state->'seriOrbRemovedAt' then
    new.state := case when old.state ? 'seriOrbRemovedAt'
      then jsonb_set(new.state,'{seriOrbRemovedAt}',old.state->'seriOrbRemovedAt')
      else new.state - 'seriOrbRemovedAt' end;
  end if;
  return new;
end $$;
revoke all on function baba_raid.track_seri_orb() from public, anon, authenticated;

create or replace trigger baba_track_seri_orb
before insert or update of state on public.baba_rpg_profiles
for each row execute function baba_raid.track_seri_orb();

-- Retain the original grant-day and timestamp boundaries. A worn orb remains
-- effective across resets. Unequipping preserves only the current round.
create or replace function public.baba_rpg_daily_limit(p_member text, p_at timestamptz)
returns bigint language sql stable set search_path = public, pg_temp as $$
  with quota_window as (
    select public.baba_trip_window_start(p_at) as starts_at
  ), quota_round as (
    select w.starts_at, coalesce((
      select max(r.reset_at)
      from public.baba_game_quota_resets r
      where r.reset_at >= w.starts_at and r.reset_at <= p_at
    ), '-infinity'::timestamptz) as reset_at
    from quota_window w
  )
  select 20 + coalesce((
    select sum(g.trips) from public.baba_rpg_member_grants g
    where g.member_id = p_member
      and g.grant_day between (w.starts_at at time zone 'Asia/Seoul')::date
                          and (p_at at time zone 'Asia/Seoul')::date
      and g.granted_at >= w.starts_at
      and g.granted_at <= p_at
      and g.granted_at > w.reset_at
  ), 0) + case when exists (
    select from public.baba_rpg_profiles p
    where p.member_id = p_member and (
      baba_raid.wears_seri_orb(p.state)
      or ((p.state->>'seriOrbRemovedAt')::timestamptz between w.starts_at and p_at
          and (p.state->>'seriOrbRemovedAt')::timestamptz > w.reset_at)
    )
  ) then 5 else 0 end
  from quota_round w
$$;
revoke all on function public.baba_rpg_daily_limit(text,timestamptz) from public, anon, authenticated;
grant execute on function public.baba_rpg_daily_limit(text,timestamptz) to service_role;
