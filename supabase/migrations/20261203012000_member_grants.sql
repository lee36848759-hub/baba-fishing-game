create table public.baba_rpg_member_names(member_id text primary key,nickname text not null);
alter table public.baba_rpg_member_names enable row level security;
revoke all on public.baba_rpg_member_names from public,anon,authenticated;
grant select,insert,update on public.baba_rpg_member_names to service_role;
insert into public.baba_rpg_member_names
 select distinct on(member_id) member_id,nickname from public.baba_game_plays_v3 order by member_id,started_at desc;
create table public.baba_rpg_member_grants(
 request_id uuid primary key,admin_id text not null,member_id text not null references public.baba_rpg_member_names,
 grant_day date not null,trips integer not null check(trips>=0),coins integer not null check(coins>=0),
 granted_at timestamptz not null default clock_timestamp(),check(trips>0 or coins>0));
alter table public.baba_rpg_member_grants enable row level security;
revoke all on public.baba_rpg_member_grants from public,anon,authenticated;
grant select,insert on public.baba_rpg_member_grants to service_role;
create index baba_rpg_member_grants_day on public.baba_rpg_member_grants(member_id,grant_day);
create function public.baba_rpg_daily_limit(p_member text,p_at timestamptz)
returns bigint language sql stable set search_path to public,pg_temp as $$
 select 20+coalesce(sum(trips),0) from baba_rpg_member_grants where member_id=p_member
 and grant_day=(p_at at time zone 'Asia/Seoul')::date
 and granted_at>coalesce((select max(reset_at) from baba_game_quota_resets where play_date=(p_at at time zone 'Asia/Seoul')::date),'-infinity'::timestamptz)
$$;
create function public.baba_rpg_member_grant(p_admin text,p_request uuid,p_member text,p_day date,p_trips integer,p_coins integer)
returns void language plpgsql set search_path to public,pg_temp as $$
declare prior baba_rpg_member_grants; profile baba_rpg_profiles; dest text[]; 
begin
 perform pg_advisory_xact_lock_shared(419882,335);
 perform pg_advisory_xact_lock(hashtextextended(p_member,311));
 insert into baba_rpg_member_grants(request_id,admin_id,member_id,grant_day,trips,coins)
 values(p_request,p_admin,p_member,p_day,p_trips,p_coins) on conflict(request_id) do nothing;
 if not found then
  select * into strict prior from baba_rpg_member_grants where request_id=p_request;
  if (prior.admin_id,prior.member_id,prior.grant_day,prior.trips,prior.coins) is distinct from (p_admin,p_member,p_day,p_trips,p_coins) then raise exception 'INVALID_REQUEST'; end if;
  return;
 end if;
 if p_day<>(clock_timestamp() at time zone 'Asia/Seoul')::date then raise exception 'RESET_DAY_CHANGED'; end if;
 if p_coins>0 then
  insert into baba_rpg_profiles(member_id,revision,state) values(p_member,0,'{"active":null,"crew":{},"trips":{},"day":"","used":0}') on conflict do nothing;
  select * into strict profile from baba_rpg_profiles where member_id=p_member;
  dest=case when profile.state->>'active' is null then array['pendingCoins'] else array['crew',profile.state->>'active','coins'] end;
  update baba_rpg_profiles set state=jsonb_set(state,dest,to_jsonb(coalesce((state #>> dest)::bigint,0)+p_coins)),revision=revision+1 where member_id=p_member;
 end if;
end $$;
revoke all on function public.baba_rpg_member_grant(text,uuid,text,date,integer,integer),public.baba_rpg_daily_limit(text,timestamptz) from public,anon,authenticated;
grant execute on function public.baba_rpg_member_grant(text,uuid,text,date,integer,integer),public.baba_rpg_daily_limit(text,timestamptz) to service_role;
CREATE OR REPLACE FUNCTION public.baba_v3_start(p_id uuid, p_member text, p_nick text, p_location text, p_fish text, p_kg numeric, p_cm integer, p_score integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_play baba_game_plays_v3;
  v_used int;
  v_generation bigint;
  v_limit bigint;
  v_at timestamptz;
begin
  -- Starts can run together. A global reset takes the exclusive form of this lock.
  perform pg_advisory_xact_lock_shared(419882, 335);
  perform pg_advisory_xact_lock(hashtextextended(p_member, 3));
  v_at := clock_timestamp();
  v_limit := baba_rpg_daily_limit(p_member,v_at);
  select q.used, q.generation into v_used, v_generation from baba_v335_quota(p_member, v_at) q;
  select * into v_play from baba_game_plays_v3 where id = p_id;
  if found then
    if v_play.member_id <> p_member or v_play.location <> p_location or v_play.caught_at is not null
        or v_play.started_at < v_at - interval '15 minutes' then raise exception 'INVALID_PLAY'; end if;
  else
    if v_used >= v_limit and coalesce(current_setting('baba.stamina_validated',true),'') <> 'yes' then raise exception 'DAILY_LIMIT_REACHED'; end if;
    insert into baba_game_plays_v3
      (id, member_id, nickname, location, species, weight_kg, length_cm, score, started_at, quota_generation)
    values
      (p_id, p_member, p_nick, p_location, p_fish, p_kg, p_cm, round(p_kg::numeric(8,2)*100)::int + 10*p_cm, v_at, v_generation)
    returning * into v_play;
    v_used := v_used + 1;
  end if;
  return jsonb_build_object('playId', v_play.id, 'remaining', greatest(0, v_limit - v_used), 'limit', 20, 'dailyLimit', v_limit,
    'catch', jsonb_build_object('name', v_play.species, 'kg', v_play.weight_kg, 'cm', v_play.length_cm, 'score', v_play.score));
end $function$;

create function public.baba_rpg_member_quota(p_member text,p_name text)
returns jsonb language plpgsql set search_path to public,pg_temp as $$
declare at_time timestamptz:=statement_timestamp(); maximum bigint; used integer;
begin
 if not exists(select 1 from baba_rpg_member_names where member_id=p_member and nickname=p_name) then
  insert into baba_rpg_member_names values(p_member,p_name) on conflict(member_id) do update set nickname=excluded.nickname;
 end if;
 select q.used,baba_rpg_daily_limit(p_member,at_time) into used,maximum from baba_v335_quota(p_member,at_time) q;
 return jsonb_build_object('dailyLimit',maximum,'remaining',greatest(0,maximum-used));
end $$;
revoke all on function public.baba_rpg_member_quota(text,text) from public,anon,authenticated;
grant execute on function public.baba_rpg_member_quota(text,text) to service_role;
