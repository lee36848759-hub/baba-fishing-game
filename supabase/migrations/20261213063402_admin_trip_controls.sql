-- Preserve the active window when the recurring schedule changes.
select pg_advisory_xact_lock(419882, 335);

create table public.baba_trip_reset_schedules (
  effective_at timestamptz primary key,
  times time[] not null,
  previous_window timestamptz not null,
  admin_id text not null
);

create table public.baba_trip_reset_appointments (
  reset_at timestamptz primary key,
  admin_id text not null
);

create table public.baba_admin_boss_encounters (
  member_id text not null,
  location text not null,
  species text not null,
  remaining integer not null check (remaining > 0),
  setting_id uuid not null,
  admin_id text not null,
  primary key (member_id, location)
);

alter table public.baba_trip_reset_schedules enable row level security;
alter table public.baba_trip_reset_appointments enable row level security;
alter table public.baba_admin_boss_encounters enable row level security;
revoke all on public.baba_trip_reset_schedules, public.baba_trip_reset_appointments,
  public.baba_admin_boss_encounters from public, anon, authenticated;
grant select, insert on public.baba_trip_reset_schedules to service_role;
grant select, insert, delete on public.baba_trip_reset_appointments to service_role;
grant select, insert, update, delete on public.baba_admin_boss_encounters to service_role;

create function public.baba_trip_reset_times(p_at timestamptz)
returns time[] language sql stable set search_path to pg_catalog as $$
  select coalesce(
    (select times from public.baba_trip_reset_schedules where effective_at <= p_at order by effective_at desc limit 1),
    array[time '09:00', time '13:00', time '17:00', time '21:00']
  )
$$;

create or replace function public.baba_trip_window_start(p_at timestamptz)
returns timestamptz language sql stable strict set search_path to pg_catalog as $$
  with settings as (
    select p_at at time zone 'Asia/Seoul' as local_at,
      (select effective_at from public.baba_trip_reset_schedules where effective_at <= p_at order by effective_at desc limit 1) as effective_at
  ), recurring as (
    select max(candidate.at) as starts_at
    from settings s
    cross join unnest(public.baba_trip_reset_times(p_at)) as reset(at_time)
    cross join lateral (
      select (s.local_at::date - (s.local_at::time < reset.at_time)::integer + reset.at_time) at time zone 'Asia/Seoul' as at
    ) candidate
    where candidate.at >= coalesce(s.effective_at, '-infinity'::timestamptz)
  )
  select greatest(
    (select starts_at from recurring),
    (select previous_window from public.baba_trip_reset_schedules where effective_at = (select effective_at from settings)),
    (select reset_at from public.baba_trip_reset_appointments where reset_at <= p_at order by reset_at desc limit 1)
  )
$$;

create function public.baba_admin_set_trip_times(p_admin text, p_times time[])
returns void language plpgsql set search_path to pg_catalog as $$
declare
  v_times time[];
  v_at timestamptz;
begin
  if p_times is null or cardinality(p_times) not between 1 and 24 or exists (
    select from unnest(p_times) as reset(at_time)
    where at_time is null or at_time >= time '24:00' or extract(second from at_time) <> 0
  ) then raise exception 'INVALID_TRIP_TIMES'; end if;
  select array_agg(distinct at_time order by at_time) into v_times from unnest(p_times) as reset(at_time);
  perform pg_advisory_xact_lock(419882, 335);
  v_at := clock_timestamp();
  if v_times = public.baba_trip_reset_times(v_at) then return; end if;
  insert into public.baba_trip_reset_schedules (effective_at, times, previous_window, admin_id)
  values (v_at, v_times, public.baba_trip_window_start(v_at), p_admin);
end
$$;

create function public.baba_admin_set_trip_appointment(p_admin text, p_at timestamptz, p_cancel boolean)
returns void language plpgsql set search_path to pg_catalog as $$
begin
  perform pg_advisory_xact_lock(419882, 335);
  if p_at <= clock_timestamp() then raise exception 'RESET_TIME_PASSED'; end if;
  if p_cancel then
    delete from public.baba_trip_reset_appointments where reset_at = p_at;
  else
    insert into public.baba_trip_reset_appointments (reset_at, admin_id)
    values (p_at, p_admin) on conflict (reset_at) do nothing;
  end if;
end
$$;

create or replace function public.baba_rpg_member_quota(p_member text, p_name text)
returns jsonb language plpgsql set search_path to public, pg_temp as $$
declare
  at_time timestamptz := statement_timestamp();
  maximum bigint;
  used integer;
begin
  if not exists(select 1 from baba_rpg_member_names where member_id=p_member and nickname=p_name) then
    insert into baba_rpg_member_names values(p_member,p_name) on conflict(member_id) do update set nickname=excluded.nickname;
  end if;
  select q.used, baba_rpg_daily_limit(p_member,at_time) into used,maximum from baba_v335_quota(p_member,at_time) q;
  return jsonb_build_object('dailyLimit',maximum,'remaining',greatest(0,maximum-used),
    'resetTimes',baba_trip_reset_times(at_time));
end
$$;

create function public.baba_admin_set_boss_encounter(
  p_admin text, p_member text, p_location text, p_species text, p_count integer, p_setting uuid, p_previous uuid
)
returns void language plpgsql set search_path to pg_catalog as $$
declare
  v_setting uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_member,311));
  if not exists (select from public.baba_admin_game_roster where member_id = p_member) then
    raise exception 'MEMBER_NOT_FOUND';
  end if;
  select setting_id into v_setting from public.baba_admin_boss_encounters where member_id=p_member and location=p_location;
  if v_setting=p_setting or (p_count=0 and v_setting is null) then return; end if;
  if v_setting is distinct from p_previous then raise exception 'BOSS_SETTING_CHANGED'; end if;
  if p_count=0 then
    delete from public.baba_admin_boss_encounters where member_id=p_member and location=p_location;
  else
    insert into public.baba_admin_boss_encounters (member_id,location,species,remaining,setting_id,admin_id)
    values (p_member,p_location,p_species,p_count,p_setting,p_admin)
    on conflict (member_id,location) do update set species=excluded.species, remaining=excluded.remaining,
      setting_id=excluded.setting_id, admin_id=excluded.admin_id;
  end if;
end
$$;

create function public.baba_rpg_start_with_boss(
  m text, n text, rev bigint, body jsonb, id uuid, payload jsonb, p_setting uuid
)
returns jsonb language plpgsql set search_path to pg_catalog as $$
declare
  v_location text := payload->'catch'->>'loc';
  v_boss public.baba_admin_boss_encounters;
  v_encounter jsonb;
  v_result jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended(m,311));
  select result into v_result from public.baba_rpg_receipts where member_id=m and action='start' and request_id=id;
  if found then return v_result; end if;
  select * into v_boss from public.baba_admin_boss_encounters where member_id=m and location=v_location;
  if v_boss.setting_id is distinct from p_setting then raise exception 'RPG_CONFLICT'; end if;
  if p_setting is not null then
    v_encounter := case when v_location='blackRoad' then body->'trips'->id::text->'nextFight' else payload->'catch' end;
    if v_encounter->>'name' is distinct from v_boss.species or v_encounter->>'boss' is distinct from 'true' then
      raise exception 'INVALID_PLAY';
    end if;
  end if;
  v_result := public.baba_rpg_commit(m,n,rev,body,'start',id,payload);
  if v_boss.remaining=1 then
    delete from public.baba_admin_boss_encounters where member_id=m and location=v_location;
  elsif v_boss.remaining>1 then
    update public.baba_admin_boss_encounters set remaining=remaining-1 where member_id=m and location=v_location;
  end if;
  return v_result;
end
$$;

revoke execute on function public.baba_trip_reset_times(timestamptz), public.baba_trip_window_start(timestamptz),
  public.baba_admin_set_trip_times(text,time[]), public.baba_admin_set_trip_appointment(text,timestamptz,boolean),
  public.baba_admin_set_boss_encounter(text,text,text,text,integer,uuid,uuid),
  public.baba_rpg_start_with_boss(text,text,bigint,jsonb,uuid,jsonb,uuid) from public, anon, authenticated;
grant execute on function public.baba_trip_reset_times(timestamptz), public.baba_trip_window_start(timestamptz),
  public.baba_admin_set_trip_times(text,time[]), public.baba_admin_set_trip_appointment(text,timestamptz,boolean),
  public.baba_admin_set_boss_encounter(text,text,text,text,integer,uuid,uuid),
  public.baba_rpg_start_with_boss(text,text,bigint,jsonb,uuid,jsonb,uuid) to service_role;
