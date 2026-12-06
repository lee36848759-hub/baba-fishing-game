create or replace function public.baba_trip_window_start(p_at timestamptz)
returns timestamptz language sql immutable strict parallel safe set search_path=pg_catalog as $$
  select (local_at::date + case when local_at::time >= time '18:00' then time '18:00'
                               when local_at::time >= time '12:00' then time '12:00'
                               else time '00:00' end) at time zone 'Asia/Seoul'
  from (select p_at at time zone 'Asia/Seoul' as local_at) t
$$;
CREATE OR REPLACE FUNCTION public.baba_v335_quota(p_member text, p_at timestamp with time zone)
 RETURNS TABLE(used integer, generation bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with day as (
    select (p_at at time zone 'Asia/Seoul')::date as d
  ), quota_round as (
    select d, coalesce((select max(r.generation) from baba_game_quota_resets r where r.play_date = d), 0) as g
    from day
  )
  select
    case when q.g = 0 and public.baba_trip_window_start(p_at) = (q.d::timestamp at time zone 'Asia/Seoul') then coalesce((select u.used_count from baba_game_daily_usage u
      where u.member_id = p_member and u.play_date = q.d), 0) else 0 end
    + (select count(*)::int from baba_game_plays_v3 p where p.member_id = p_member
        and p.started_at >= public.baba_trip_window_start(p_at)
        and p.started_at < ((q.d + 1)::timestamp at time zone 'Asia/Seoul')
        and p.quota_generation = q.g), q.g
  from quota_round q;
$function$;
CREATE OR REPLACE FUNCTION public.baba_rpg_daily_limit(p_member text, p_at timestamp with time zone)
 RETURNS bigint
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
 select 20+coalesce(sum(trips),0) from baba_rpg_member_grants where member_id=p_member
 and grant_day=(p_at at time zone 'Asia/Seoul')::date
 and granted_at>=public.baba_trip_window_start(p_at)
 and granted_at>coalesce((select max(reset_at) from baba_game_quota_resets where play_date=(p_at at time zone 'Asia/Seoul')::date),'-infinity'::timestamptz)
$function$;
