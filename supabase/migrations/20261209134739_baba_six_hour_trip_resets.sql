-- Trip quota resets every six hours from midnight in Asia/Seoul.
-- Replace only the time-window helper used by existing trip quota and grant queries.
CREATE OR REPLACE FUNCTION public.baba_trip_window_start(p_at timestamp with time zone)
 RETURNS timestamp with time zone
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE STRICT
 SET search_path TO 'pg_catalog'
AS $function$
  select (local_at::date + case when local_at::time >= time '18:00' then time '18:00'
                               when local_at::time >= time '12:00' then time '12:00'
                               when local_at::time >= time '06:00' then time '06:00'
                               else time '00:00' end) at time zone 'Asia/Seoul'
  from (select p_at at time zone 'Asia/Seoul' as local_at) t
$function$;
