-- Serialize the schedule switch with active trip starts and manual resets.
select pg_advisory_xact_lock(419882, 335);

-- Daily trip windows start at 09:00, 13:00, 17:00 and 21:00 in Asia/Seoul.
-- The 21:00 window spans midnight and ends at 09:00 on the following day.
CREATE OR REPLACE FUNCTION public.baba_trip_window_start(p_at timestamp with time zone)
 RETURNS timestamp with time zone
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE STRICT
 SET search_path TO 'pg_catalog'
AS $function$
  select (case when local_at::time < time '09:00'
               then local_at::date - 1 + time '21:00'
               else local_at::date + case when local_at::time >= time '21:00' then time '21:00'
                                         when local_at::time >= time '17:00' then time '17:00'
                                         when local_at::time >= time '13:00' then time '13:00'
                                         else time '09:00' end
          end) at time zone 'Asia/Seoul'
  from (select p_at at time zone 'Asia/Seoul' as local_at) t
$function$;

-- Count the active window by timestamps. Calendar-day generations must not
-- split one overnight window or discard plays after a previous-day manual reset.
CREATE OR REPLACE FUNCTION public.baba_v335_quota(p_member text, p_at timestamp with time zone)
 RETURNS TABLE(used integer, generation bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with quota_window as (
    select public.baba_trip_window_start(p_at) as starts_at
  ), quota_round as (
    select w.starts_at, r.reset_at, coalesce(r.generation, 0) as generation
    from quota_window w
    left join lateral (
      select reset_at, generation
      from public.baba_game_quota_resets
      where reset_at >= w.starts_at and reset_at <= p_at
      order by reset_at desc, generation desc
      limit 1
    ) r on true
  )
  select (
    select count(*)::integer
    from public.baba_game_plays_v3 p
    where p.member_id = p_member
      and p.started_at >= greatest(q.starts_at, coalesce(q.reset_at, q.starts_at))
      and p.started_at <= p_at
      and not p.bungman_free
  ), q.generation
  from quota_round q
$function$;

-- Purchased/granted trips last until the next scheduled or manual reset,
-- including grants made on the previous calendar day during the same window.
CREATE OR REPLACE FUNCTION public.baba_rpg_daily_limit(p_member text, p_at timestamp with time zone)
 RETURNS bigint
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with quota_window as (
    select public.baba_trip_window_start(p_at) as starts_at
  )
  select 20 + coalesce(sum(g.trips), 0)
  from quota_window w
  join public.baba_rpg_member_grants g on g.member_id = p_member
    and g.grant_day between (w.starts_at at time zone 'Asia/Seoul')::date
                        and (p_at at time zone 'Asia/Seoul')::date
    and g.granted_at >= w.starts_at
    and g.granted_at <= p_at
    and g.granted_at > coalesce((
      select max(r.reset_at)
      from public.baba_game_quota_resets r
      where r.reset_at >= w.starts_at and r.reset_at <= p_at
    ), '-infinity'::timestamptz)
$function$;
