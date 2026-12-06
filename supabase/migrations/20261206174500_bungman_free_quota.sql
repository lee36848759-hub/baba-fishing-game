ALTER TABLE public.baba_game_plays_v3 ADD COLUMN bungman_free boolean NOT NULL DEFAULT false;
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
        and not p.bungman_free and p.quota_generation = q.g), q.g
  from quota_round q;
$function$;
CREATE OR REPLACE FUNCTION public.baba_rpg_start_with_quota(p_id uuid, p_member text, p_nick text, p_location text, p_fish text, p_kg numeric, p_cm integer, p_score integer, p_free boolean)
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
    if not p_free and v_used >= v_limit and coalesce(current_setting('baba.stamina_validated',true),'') <> 'yes' then raise exception 'DAILY_LIMIT_REACHED'; end if;
    insert into baba_game_plays_v3
      (id, member_id, nickname, location, species, weight_kg, length_cm, score, started_at, quota_generation, bungman_free)
    values
      (p_id, p_member, p_nick, p_location, p_fish, p_kg, p_cm, round(p_kg::numeric(8,2)*100)::int + 10*p_cm, v_at, v_generation, p_free)
    returning * into v_play;
    if not p_free then v_used := v_used + 1; end if;
  end if;
  return jsonb_build_object('playId', v_play.id, 'remaining', greatest(0, v_limit - v_used), 'limit', 20, 'dailyLimit', v_limit,
    'catch', jsonb_build_object('name', v_play.species, 'kg', v_play.weight_kg, 'cm', v_play.length_cm, 'score', v_play.score));
end $function$;
REVOKE ALL ON FUNCTION public.baba_rpg_start_with_quota(uuid,text,text,text,text,numeric,integer,integer,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.baba_rpg_start_with_quota(uuid,text,text,text,text,numeric,integer,integer,boolean) TO service_role;
CREATE OR REPLACE FUNCTION public.baba_v3_start(p_id uuid, p_member text, p_nick text, p_location text, p_fish text, p_kg numeric, p_cm integer, p_score integer)
 RETURNS jsonb
 LANGUAGE sql SET search_path TO public AS $$ SELECT public.baba_rpg_start_with_quota($1,$2,$3,$4,$5,$6,$7,$8,false) $$;
CREATE OR REPLACE FUNCTION public.baba_rpg_commit(m text, n text, rev bigint, body jsonb, op text, id uuid, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare prev jsonb; actual bigint; base jsonb='{}'; f jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(m,311));
 select result into prev from baba_rpg_receipts where member_id=m and action=op and request_id=id;
 if found then return prev; end if;
 select revision into actual from baba_rpg_profiles where member_id=m;
 if coalesce(actual,0)<>rev then raise exception 'RPG_CONFLICT'; end if;
 if op='start' then
  f=payload->'catch';
  base=baba_rpg_start_with_quota(id,m,n,f->>'loc',f->>'name',(f->>'kg')::numeric,(f->>'cm')::integer,(f->>'score')::integer,coalesce((f->>'bungman')::boolean,false));
  base=base||(payload-'remaining');
 elsif op='saveCatch' then
  base=payload;
  if not baba_v3_land(m,id) then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;
 end if;
 insert into baba_rpg_profiles values(m,rev+1,body) on conflict(member_id) do update set revision=excluded.revision,state=excluded.state;
 insert into baba_rpg_receipts values(m,op,id,base);
 return base;
end;$function$;
