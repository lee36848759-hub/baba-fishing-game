BEGIN;
SET LOCAL lock_timeout='3s';
SELECT pg_advisory_xact_lock(419882,361);
DO $$BEGIN
 IF (clock_timestamp() AT TIME ZONE 'Asia/Seoul')::date>=date '2027-01-01' OR EXISTS(SELECT FROM public.baba_rank_closings WHERE month_start>=date '2027-01-01')
 OR EXISTS(SELECT FROM baba_raid.cup_month_records WHERE month_start>=date '2027-01-01')
 THEN RAISE EXCEPTION 'requires reviewed backfill'; END IF;
END$$;
CREATE SCHEMA baba_period;
REVOKE ALL ON SCHEMA baba_period FROM PUBLIC;
GRANT USAGE ON SCHEMA baba_period TO service_role;
CREATE FUNCTION baba_period.first_day(d date) RETURNS date IMMUTABLE STRICT LANGUAGE sql SET search_path=pg_catalog AS $$
 SELECT CASE WHEN d<date '2027-01-01' THEN date_trunc('month',d::timestamp)::date ELSE greatest(date '2027-01-01',d-(extract(isodow from d)::int-1)) END $$;
CREATE FUNCTION baba_period.next_day(d date) RETURNS date IMMUTABLE STRICT LANGUAGE sql SET search_path=pg_catalog AS $$
 SELECT CASE WHEN d<date '2027-01-01' THEN (d+interval '1 month')::date WHEN d=date '2027-01-01' THEN date '2027-01-04' ELSE d+7 END $$;
CREATE FUNCTION baba_period.key(d date) RETURNS text IMMUTABLE STRICT LANGUAGE sql SET search_path=pg_catalog AS $$
 SELECT to_char(d::timestamp,CASE WHEN d<date '2027-01-01' THEN 'YYYY-MM' ELSE 'YYYY-MM-DD' END) $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA baba_period FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA baba_period TO service_role;
ALTER TABLE baba_raid.cup_month_records DROP CONSTRAINT cup_month_records_month_start_check,
 ADD CONSTRAINT cup_month_records_month_start_check CHECK(month_start=baba_period.first_day(month_start)) NOT VALID;
ALTER TABLE baba_raid.cup_month_records VALIDATE CONSTRAINT cup_month_records_month_start_check;
CREATE OR REPLACE FUNCTION baba_raid.save_cup_records(p_room uuid)
 RETURNS void
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$
 with period as materialized (
  select baba_period.first_day((clock_timestamp() at time zone 'Asia/Seoul')::date) as month_start
 ), finals as (
  select c.kind,c.start_ms,(c.end_ms-c.start_ms)/50 as cutoff,
    p.member_id,p.nickname,p.seat,p.tick,(p.score->>'lines')::int as lines,
    (p.score->>'count')::int as fish_count,
    (p.score->>'lastCatch')::int as caught,
    (p.score->>'completedAt')::int as completed
  from baba_raid.contests c join baba_raid.contest_players p on p.room_id=c.id
  where c.id=p_room and c.paid and p.played and not p.forfeited
    and (p.score->>'rank')::int between 1 and 4
 ), qualified as materialized (
  select kind,member_id,nickname,case when kind='bingo' then completed else fish_count end as best,
   start_ms+50::bigint*(case when kind='bingo' then completed else caught end) as achieved_ms,seat
  from finals
  where start_ms is not null and cutoff>0 and (
   (kind='bingo' and lines>=3 and completed between 1 and least(12000,cutoff,tick))
   or (kind='count' and fish_count>0 and caught between 1 and least(2400,cutoff,tick))
  )
 ), lifetime as (
  insert into baba_raid.cup_records as pb(kind,member_id,nickname,best,achieved_ms,seat)
  select kind,member_id,nickname,best,achieved_ms,seat from qualified order by member_id
  on conflict (kind,member_id) do update
  set best=excluded.best,achieved_ms=excluded.achieved_ms,nickname=excluded.nickname,seat=excluded.seat
  where (pb.kind='bingo' and excluded.best<pb.best)
    or (pb.kind='count' and excluded.best>pb.best)
    or (excluded.best=pb.best and excluded.achieved_ms<pb.achieved_ms)
 )
 insert into baba_raid.cup_month_records as pb(month_start,kind,member_id,nickname,best,achieved_ms,seat)
 select month_start,kind,member_id,nickname,best,achieved_ms,seat
 from qualified cross join period order by member_id
 on conflict (month_start,kind,member_id) do update
 set best=excluded.best,achieved_ms=excluded.achieved_ms,nickname=excluded.nickname,seat=excluded.seat
 where (pb.kind='bingo' and excluded.best<pb.best)
    or (pb.kind='count' and excluded.best>pb.best)
    or (excluded.best=pb.best and excluded.achieved_ms<pb.achieved_ms);
$function$;
CREATE OR REPLACE FUNCTION baba_raid.dark_month_winners(p_month date, p_mode text)
 RETURNS TABLE(member_id text, nickname text, metric bigint, place bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
  with bounds as (
    select baba_period.first_day(p_month)::timestamp as month_start
  ), runs as (
    select p.member_id,p.nickname,p.caught_at,p.id,
           case p_mode when 'six' then p.dark_six_ticks::bigint
                       when 'count' then jsonb_array_length(p.dark_catches)::bigint end as metric
    from public.baba_game_plays_v3 p cross join bounds b
    where p.location='darkSea'
      and p.caught_at>=b.month_start at time zone 'Asia/Seoul'
      and p.caught_at<baba_period.next_day(b.month_start::date)::timestamp at time zone 'Asia/Seoul'
      and ((p_mode='six' and p.dark_six_ticks is not null)
        or (p_mode='count' and p.dark_catches is not null
          -- Preserve the date the count board was launched. Earlier runs never qualified.
          and p.caught_at>=timestamptz '2026-12-17 05:02:14+00'))
  ), best as (
    select distinct on (r.member_id) r.*,
           case when p_mode='six' then r.metric else -r.metric end as sort_metric
    from runs r
    order by r.member_id,sort_metric,r.caught_at,r.id
  )
  select b.member_id,coalesce(nullif(n.nickname,''),nullif(b.nickname,''),'회원'),b.metric,
         row_number() over(order by b.sort_metric,b.caught_at,b.id)
  from best b left join public.baba_rpg_member_names n on n.member_id=b.member_id
$function$;
CREATE OR REPLACE FUNCTION baba_raid.kuwa_month_winners(p_month date)
 RETURNS TABLE(member_id text, nickname text, metric bigint, place bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
  with bounds as (
    select baba_period.first_day(p_month)::timestamp as month_start
  ), best as (
    select distinct on (s.member_id) s.*
    from baba_raid.kuwa_successes s cross join bounds b
    where s.finished_at>=b.month_start at time zone 'Asia/Seoul'
      and s.finished_at<baba_period.next_day(b.month_start::date)::timestamp at time zone 'Asia/Seoul'
    order by s.member_id,s.shot_ms,s.finished_at,s.finish_id
  )
  select b.member_id,coalesce(nullif(n.nickname,''),nullif(b.nickname,''),'회원'),
    b.shot_ms::bigint,row_number() over(order by b.shot_ms,b.finished_at,b.finish_id,b.member_id)
  from best b left join public.baba_rpg_member_names n on n.member_id=b.member_id
$function$;
CREATE OR REPLACE FUNCTION baba_raid.ocean_winners(p_month date)
 RETURNS TABLE(member_id text, nickname text, kg numeric, fish_count integer, place bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
  with best as (
    select distinct on (p.member_id) p.member_id,p.nickname,p.id,p.caught_at,p.ocean_kg,
           jsonb_array_length(p.ocean_catches) as fish_count
    from public.baba_game_plays_v3 p
    where p.location='oceanLight' and p.caught_at>=p_month::timestamp at time zone 'Asia/Seoul'
      and p.caught_at<baba_period.next_day(p_month::date)::timestamp at time zone 'Asia/Seoul'
    order by p.member_id,p.ocean_kg desc,fish_count desc,p.caught_at,p.id
  )
  select b.member_id,b.nickname,b.ocean_kg,b.fish_count,
         row_number() over (order by b.ocean_kg desc,b.fish_count desc,b.caught_at,b.id)
  from best b
$function$;
CREATE OR REPLACE FUNCTION public.baba_cup_rankings(p_member text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
 with modes(kind) as (values ('bingo'::text),('count'::text)), shown as (
  select m.kind,r.place,r.member_id=p_member as mine,
   jsonb_build_object('rank',r.place,'name',r.nickname,
     case when m.kind='bingo' then 'ticks' else 'count' end,r.metric) as item
  from modes m cross join lateral baba_raid.cup_month_winners(
   baba_period.first_day((statement_timestamp() at time zone 'Asia/Seoul')::date),m.kind) r
  where r.place<=10 or r.member_id=p_member
 )
 select jsonb_object_agg(m.kind,jsonb_build_object(
  'top',coalesce((select jsonb_agg(s.item order by s.place) from shown s
                   where s.kind=m.kind and s.place<=10),'[]'::jsonb),
  'mine',(select s.item from shown s where s.kind=m.kind and s.mine)
 )) from modes m
$function$;
CREATE OR REPLACE FUNCTION public.baba_journal_with_dark_times(p_member text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
  with period as (
    select baba_period.first_day((statement_timestamp() at time zone 'Asia/Seoul')::date) as month_start
  ), times as (
    select w.* from period p cross join lateral baba_raid.dark_month_winners(p.month_start,'six') w
  ), counts as (
    select w.* from period p cross join lateral baba_raid.dark_month_winners(p.month_start,'count') w
  )
  select public.baba_journal(p_member) || jsonb_build_object(
    'darkMonth',(select baba_period.key(month_start) from period),
    'darkSix',jsonb_build_object(
      'top',coalesce((select jsonb_agg(jsonb_build_object('place',place,'ticks',metric,'nickname',nickname)
                          order by place) from times where place<=10),'[]'::jsonb),
      'mine',(select jsonb_build_object('place',place,'ticks',metric) from times where member_id=p_member)),
    'darkCount',jsonb_build_object(
      'top',coalesce((select jsonb_agg(jsonb_build_object('place',place,'count',metric,'nickname',nickname)
                          order by place) from counts where place<=10),'[]'::jsonb),
      'mine',(select jsonb_build_object('place',place,'count',metric) from counts where member_id=p_member))
  )
$function$;
CREATE OR REPLACE FUNCTION public.baba_mini_rank(p_member text, p_event text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
 with period as (
  select baba_period.first_day((statement_timestamp() at time zone 'Asia/Seoul')::date) as month_start
 ), standings as (
  select s.nickname,s.metric,s.place,s.fish_count,s.member_id=p_member as mine
  from period d cross join lateral baba_raid.event_standings(d.month_start,p_event) s
 )
 select jsonb_build_object(
  'month',(select baba_period.key(month_start) from period),
  'rows',coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('rank',place,'nickname',nickname,
     'metric',metric,'mine',mine,'count',fish_count)) order by place) filter(where place<=100),'[]'::jsonb),
  'rank',max(place) filter(where mine),'best',coalesce(max(metric) filter(where mine),0)
 ) from standings
$function$;
CREATE OR REPLACE FUNCTION public.baba_ocean_rank(p_member text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
  with contest as (
    select baba_period.first_day((statement_timestamp() at time zone 'Asia/Seoul')::date) as month_start
  ), ranked as (
    select w.place,w.kg,w.fish_count,coalesce(n.nickname,w.nickname) as nickname,
           w.member_id=p_member as mine
    from contest c cross join lateral baba_raid.ocean_winners(c.month_start) w
    left join public.baba_rpg_member_names n on n.member_id=w.member_id
  )
  select jsonb_build_object(
    'month',(select baba_period.key(month_start) from contest),
    'rows',coalesce(jsonb_agg(jsonb_build_object(
      'rank',place,'nickname',nickname,'totalWeight',kg,'count',fish_count,'mine',mine
    ) order by place) filter (where place<=100),'[]'::jsonb),
    'best',coalesce(max(kg) filter (where mine),0),
    'rank',max(place) filter (where mine)
  ) from ranked
$function$;
CREATE OR REPLACE FUNCTION public.baba_ocean_finish(m text, rev bigint, body jsonb, id uuid, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
AS $function$
declare
  receipt jsonb;
  original jsonb;
  actual bigint;
  pending jsonb;
  hero text;
  started timestamptz;
  stamp timestamptz;
  month_start timestamp;
  won boolean;
  abandoned boolean;
  landed integer;
  fish jsonb;
  head jsonb;
  total numeric;
  best numeric;
  top_xp integer;
  final_state jsonb;
  field text;
  path text[];
begin
  if nullif(m,'') is null or id is null then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;
  -- Serialize against the existing KST month close before taking member locks.
  perform pg_advisory_xact_lock_shared(419882,361);
  perform pg_advisory_xact_lock(hashtextextended(m,311));
  select r.result into receipt from public.baba_rpg_receipts r
    where r.member_id=m and r.action='oceanFinish' and r.request_id=baba_ocean_finish.id;
  if found then return receipt; end if;

  select p.revision,p.state into actual,original from public.baba_rpg_profiles p
    where p.member_id=m for update;
  if not found then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;
  if actual is distinct from rev then raise exception 'RPG_CONFLICT'; end if;
  pending := original->'trips'->(id::text);
  hero := pending->>'hero';
  if pending->>'loc' is distinct from 'oceanLight'
     or pending #>> '{dark,context,loc}' is distinct from 'oceanLight'
     or nullif(hero,'') is null or jsonb_typeof(original->'crew'->hero) is distinct from 'object' then
    raise exception 'INVALID_OR_EXPIRED_PLAY';
  end if;
  select g.started_at into started from public.baba_game_plays_v3 g
    where g.id=baba_ocean_finish.id and g.member_id=m and g.location='oceanLight'
      and g.caught_at is null and g.ocean_catches is null for update;
  stamp := clock_timestamp();
  if started is null or started<stamp-interval '24 hours' then
    raise exception 'INVALID_OR_EXPIRED_PLAY';
  end if;

  if jsonb_typeof(payload->'abandoned') is distinct from 'boolean'
     or jsonb_typeof(payload->'completed') is distinct from 'boolean'
     or jsonb_typeof(payload->'count') is distinct from 'number'
     or jsonb_typeof(payload->'totalWeight') is distinct from 'number'
     or jsonb_typeof(payload->'xp') is distinct from 'number'
     or jsonb_typeof(payload->'bookXp') is distinct from 'number'
     or jsonb_typeof(payload->'catches') is distinct from 'array'
     or jsonb_typeof(body->'crew'->hero) is distinct from 'object'
     or jsonb_typeof(body->'trips') is distinct from 'object' then
    raise exception 'INVALID_OCEAN_RESULT';
  end if;
  won := (payload->>'completed')::boolean;
  abandoned := (payload->>'abandoned')::boolean;
  landed := (payload->>'count')::integer;
  fish := payload->'catches';
  if not abandoned and stamp<started+interval '90 seconds' then
    raise exception 'OCEAN_TOO_EARLY';
  end if;
  if landed<0 or won is distinct from (not abandoned and landed>=5) then
    raise exception 'INVALID_OCEAN_RESULT';
  end if;

  if won then
    head := fish->0;
    if jsonb_array_length(fish)<>landed or exists (
      select from jsonb_array_elements(fish) f(item)
      left join public.baba_catalog c on c.location='oceanLight' and c.species=f.item->>'name'
      where c.species is null or f.item->>'boss'='true'
         or num_nonnulls(nullif(f.item->'champion'='true'::jsonb,false),
                         nullif(f.item->'mega'='true'::jsonb,false),
                         nullif(f.item->'ultra'='true'::jsonb,false))<>1
         or jsonb_typeof(f.item->'kg') is distinct from 'number'
         or (f.item->>'kg')::numeric not between .01 and 999999.99
         or round((f.item->>'kg')::numeric,2)<>(f.item->>'kg')::numeric
         or jsonb_typeof(f.item->'cm') is distinct from 'number' or (f.item->>'cm')::integer<=0
         or jsonb_typeof(f.item->'price') is distinct from 'number' or (f.item->>'price')::integer<0
         or jsonb_typeof(f.item->'score') is distinct from 'number'
         or (f.item->>'score')::integer>(head->>'score')::integer
         or (f.item->>'score')::integer<>(f.item->>'kg')::numeric*100+10*(f.item->>'cm')::integer
    ) then raise exception 'INVALID_OCEAN_RESULT'; end if;

    -- Total weight is independent of the score order and the top two grades.
    select sum((f.item->>'kg')::numeric) into total from jsonb_array_elements(fish) f(item);
    select sum(x.reward) into top_xp from (
      select case when f.item->>'ultra'='true' then 10 when f.item->>'mega'='true' then 5 else 2 end reward
      from jsonb_array_elements(fish) f(item) order by reward desc limit 2
    ) x;
    if total<>(payload->>'totalWeight')::numeric or (payload->>'bookXp')::integer<0
       or (payload->>'xp')::integer<>top_xp+(payload->>'bookXp')::integer
       or (body->'crew'->hero->>'xp')::bigint is distinct from
           (original->'crew'->hero->>'xp')::bigint+(payload->>'xp')::integer then
      raise exception 'INVALID_OCEAN_RESULT';
    end if;
    update public.baba_game_plays_v3 g
      set species=head->>'name',weight_kg=(head->>'kg')::numeric,
          length_cm=(head->>'cm')::integer,score=(head->>'score')::integer,
          caught_at=stamp,ocean_catches=fish,ocean_kg=total
      where g.id=baba_ocean_finish.id and g.member_id=m;
    final_state := body;
  else
    if jsonb_array_length(fish)<>0 or (payload->>'xp')::integer<>0
       or (payload->>'bookXp')::integer<>0 or (payload->>'totalWeight')::numeric<>0 then
      raise exception 'INVALID_OCEAN_RESULT';
    end if;
    -- No fish, inventory or experience changes on failure. Keep replayed wear
    -- on the caster's gear or its unequipped copy in the shared stock.
    final_state := original;
    if (payload->>'championWear')::integer>0 then
      foreach field in array array['condition','starterCondition','wornStock'] loop
        path := array['crew',case when field='wornStock' then original->>'active' else hero end,field];
        if jsonb_typeof(body #> path)='object' then
          final_state := jsonb_set(final_state,path,body #> path);
        end if;
      end loop;
    end if;
  end if;
  update public.baba_rpg_profiles p
    set revision=actual+1,state=final_state #- array['trips',id::text]
    where p.member_id=m and p.revision=actual;
  if not found then raise exception 'RPG_CONFLICT'; end if;

  month_start := baba_period.first_day((stamp at time zone 'Asia/Seoul')::date);
  select coalesce(max(g.ocean_kg),0) into best from public.baba_game_plays_v3 g
    where g.member_id=m and g.location='oceanLight' and g.caught_at>=month_start at time zone 'Asia/Seoul'
      and g.caught_at<baba_period.next_day(month_start::date)::timestamp at time zone 'Asia/Seoul';
  receipt := payload || jsonb_build_object('best',best);
  insert into public.baba_rpg_receipts(member_id,action,request_id,result)
    values(m,'oceanFinish',id,receipt);
  return receipt;
end
$function$;
CREATE OR REPLACE FUNCTION public.baba_previous_rank_title(p_member_id text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with previous as (
    select baba_period.first_day(baba_period.first_day((statement_timestamp() at time zone 'Asia/Seoul')::date)-1) as month_start
  )
  select jsonb_build_object(
    'month', baba_period.key(m.month_start),
    'place', coalesce((
      select p.place from public.baba_rank_prizes p
      where p.month_start = m.month_start and p.member_id = p_member_id
        and p.place between 1 and 5
      order by p.place limit 1
    ), 0)
  ) from previous m
$function$;
CREATE OR REPLACE FUNCTION public.baba_v3_rank(p_member text, p_month date, p_species text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with monthly as (
    select id,member_id,nickname,species,weight_kg,length_cm,(weight_kg*100+10*length_cm) as score,caught_at from baba_landed_fish
    where caught_at>=greatest(p_month::timestamp at time zone 'Asia/Seoul',
             coalesce((select since from public.baba_rank_seasons where month_start=p_month),'-infinity'::timestamptz)) and
          caught_at<baba_period.next_day(p_month::date)::timestamp at time zone 'Asia/Seoul'
  ), overall as (
    select distinct on(member_id) * from monthly order by member_id,score desc,caught_at,id
  ), overall_ranked as (
    select o.*, row_number() over (order by score desc,caught_at,id) as place from overall o
  ), best as (
    select distinct on(member_id) * from monthly where species=p_species
    order by member_id,weight_kg desc,length_cm desc,caught_at,id
  ), top_ten as (select * from overall_ranked order by place limit 10),
     fish_ten as (select * from best order by weight_kg desc,length_cm desc,caught_at,id limit 10),
     leaders as (select member_id from top_ten union select member_id from fish_ten),
     completed_points as (
       select t.member_id,array(select a.location from public.baba_masters a
         where a.member_id=t.member_id order by a.location) as badges
       from leaders t
     ), members as materialized (
       select m.member_id,
         case when cardinality(m.badges)=(select count(distinct location) from public.baba_catalog)
         and exists (
           select from public.baba_rpg_profiles p where p.member_id=m.member_id
           and case when jsonb_typeof(p.state #> array['crew',p.state->>'active','xp'])='number'
               then (p.state #>> array['crew',p.state->>'active','xp'])::numeric>=83650 else false end
         ) then array_append(m.badges,'master') else m.badges end as badges
       from completed_points m
     ),
     personal as (select * from monthly where member_id=p_member order by score desc,caught_at,id limit 20)
  select jsonb_build_object(
    'top',coalesce((select jsonb_agg((to_jsonb(t)-'member_id'-'id'-'place'||jsonb_build_object('badges',(select m.badges from members m where m.member_id=t.member_id))) order by place) from top_ten t),'[]'),
    'myOverall',(select jsonb_build_object('rank',place,'species',species,'weight_kg',weight_kg,'length_cm',length_cm)
                 from overall_ranked where member_id=p_member),
    'speciesTop',coalesce((select jsonb_agg((to_jsonb(t)-'member_id'-'id'||jsonb_build_object('badges',(select m.badges from members m where m.member_id=t.member_id))) order by weight_kg desc,length_cm desc,caught_at,id) from fish_ten t),'[]'),
    'mine',coalesce((select jsonb_agg(to_jsonb(t)-'member_id'-'id' order by score desc,caught_at,id) from personal t),'[]'));
$function$;
CREATE OR REPLACE FUNCTION baba_wall.guard_run()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE m date;
BEGIN
 IF TG_OP='UPDATE' AND OLD.status='won' THEN RAISE EXCEPTION 'final'; END IF;
 IF NEW.status IN ('checking','won') THEN
  IF NEW.controls IS NULL OR octet_length(NEW.controls) NOT BETWEEN 151 AND 9150
    OR octet_length(NEW.controls)-octet_length(NEW.committed) NOT BETWEEN 0 AND 500
    OR substring(NEW.controls FROM 1 FOR octet_length(NEW.committed))<>NEW.committed
    THEN RAISE EXCEPTION 'incomplete input'; END IF;
  IF NEW.received_at IS NULL THEN RAISE EXCEPTION 'missing receipt'; END IF;
  m:=baba_period.first_day((NEW.received_at AT TIME ZONE 'Asia/Seoul')::date);
  PERFORM pg_advisory_xact_lock_shared(481731,m-date '2000-01-01');
  IF EXISTS(SELECT FROM baba_wall.closure WHERE season=m)
    AND NOT (TG_OP='UPDATE' AND OLD.status='checking' AND NEW.received_at=OLD.received_at
      AND NEW.arrival=OLD.arrival AND NEW.member_key=OLD.member_key
      AND EXISTS(SELECT FROM baba_wall.closure WHERE season=m AND status='pending'))
  THEN RAISE EXCEPTION 'closed'; END IF;
 END IF;
 RETURN NEW;
END $function$;
CREATE OR REPLACE VIEW baba_wall.standings AS  WITH firsts AS (
         SELECT attempt.id,
            baba_period.first_day((attempt.received_at AT TIME ZONE 'Asia/Seoul')::date)::timestamp AS season,
            attempt.member_key,
            attempt.elapsed_ms,
            attempt.received_at,
            attempt.arrival,
            row_number() OVER (PARTITION BY (baba_period.first_day((attempt.received_at AT TIME ZONE 'Asia/Seoul')::date)::timestamp), attempt.member_key ORDER BY attempt.elapsed_ms, attempt.received_at, attempt.arrival) AS personal
           FROM baba_wall.attempt
          WHERE attempt.status = 'won'::text
        )
 SELECT id,
    season,
    member_key,
    elapsed_ms,
    row_number() OVER (PARTITION BY season ORDER BY elapsed_ms, received_at, arrival) AS place
   FROM firsts
  WHERE personal = 1;
CREATE OR REPLACE FUNCTION baba_wall.settle(m date)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE w record; amount integer; ref uuid;
BEGIN
 IF NOT EXISTS(SELECT FROM baba_wall.policy WHERE first_month<=m) THEN RETURN; END IF;
 IF m>=baba_period.first_day((clock_timestamp() AT TIME ZONE 'Asia/Seoul')::date)
   OR m<>baba_period.first_day(m) THEN RAISE EXCEPTION 'invalid season'; END IF;
 PERFORM pg_advisory_xact_lock(481731,m-date '2000-01-01');
 IF NOT EXISTS(SELECT FROM baba_wall.closure WHERE season=m AND status='pending' FOR UPDATE) THEN RETURN; END IF;
 IF EXISTS(SELECT FROM baba_wall.attempt WHERE status='checking' AND received_at>=m::timestamp AT TIME ZONE 'Asia/Seoul'
   AND received_at<baba_period.next_day(m::date)::timestamp AT TIME ZONE 'Asia/Seoul') THEN
  UPDATE baba_wall.closure SET error_code='checking' WHERE season=m; RETURN;
 END IF;
 FOR w IN SELECT s.*,a.received_at,a.arrival,coalesce(nullif(a.gear_snapshot->>'nickname',''),'회원') AS nickname
  FROM baba_wall.standings s JOIN baba_wall.attempt a USING(id)
  WHERE s.season=m AND s.place<=5 ORDER BY s.member_key
 LOOP
  amount:=baba_raid.rank_coins(false,w.place::integer);
  ref:=gen_random_uuid();
  INSERT INTO baba_wall.podium VALUES(m,w.place,w.member_key,w.id,w.elapsed_ms,ref,amount,w.received_at,w.arrival);
  INSERT INTO public.baba_rpg_member_names(member_id,nickname) VALUES(w.member_key,w.nickname) ON CONFLICT(member_id) DO NOTHING;
  PERFORM public.baba_rpg_member_grant('monthly-wallFish',ref,w.member_key,
   (clock_timestamp() AT TIME ZONE 'Asia/Seoul')::date,0,amount);
 END LOOP;
 UPDATE baba_wall.closure SET status='paid',paid_at=clock_timestamp(),error_code=NULL WHERE season=m;
END $function$;
CREATE OR REPLACE FUNCTION public.baba_wall_v1(m text, op text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
 ts timestamptz:=clock_timestamp(); this_month date:=baba_period.first_day((ts AT TIME ZONE 'Asia/Seoul')::date);
 r baba_wall.attempt; snap jsonb; rid uuid; buf bytea; req uuid; result jsonb;
BEGIN
 IF coalesce(m,'')='' OR p IS NULL THEN RAISE EXCEPTION 'auth'; END IF;
 IF NOT EXISTS(SELECT FROM baba_wall.policy WHERE first_month<=this_month) THEN
  RETURN jsonb_build_object('practice',true,'month',baba_period.key(this_month),'top','[]'::jsonb);
 END IF;
 IF op='board' THEN
  WITH ranked AS (
   SELECT s.place,s.elapsed_ms ms,coalesce(nullif(a.gear_snapshot->>'nickname',''),'회원') AS name,s.member_key
    FROM baba_wall.standings s JOIN baba_wall.attempt a USING(id)
    WHERE s.season=this_month::timestamp AND (s.place<=100 OR s.member_key=m))
  SELECT jsonb_build_object('month',baba_period.key(this_month),
   'top',coalesce(jsonb_agg(to_jsonb(x)-'member_key' ORDER BY x.place) FILTER(WHERE x.place<=100),'[]'::jsonb),
   'mine',(SELECT to_jsonb(y)-'member_key' FROM ranked y WHERE y.member_key=m))
   INTO result FROM ranked x;
  RETURN result;
 END IF;
 PERFORM pg_advisory_xact_lock(481732,hashtext(m));
 IF op='begin' THEN
  req:=(p->>'request')::uuid;
  UPDATE baba_wall.attempt SET status='expired' WHERE member_key=m AND ((status='active' AND started_at<ts-interval '210 seconds') OR (status='checking' AND received_at<ts-interval '5 minutes'));
  SELECT * INTO r FROM baba_wall.attempt WHERE member_key=m AND request_id=req;
  IF FOUND THEN
   IF r.status<>'active' OR r.started_at<ts-interval '3 seconds' THEN RAISE EXCEPTION 'expired'; END IF;
  ELSE
   IF EXISTS(SELECT FROM baba_wall.attempt WHERE member_key=m AND started_at>ts-interval '3 seconds') THEN RAISE EXCEPTION 'slow down'; END IF;
   SELECT state->'crew'->(state->>'active') INTO snap FROM public.baba_rpg_profiles WHERE member_id=m FOR SHARE;
   IF snap IS NULL OR snap->>'hero' IS NULL THEN RAISE EXCEPTION 'no hero'; END IF;
   INSERT INTO baba_wall.attempt(id,member_key,request_id,started_at,ruleset,seed,gear_snapshot,status)
    VALUES(gen_random_uuid(),m,req,clock_timestamp(),1,floor(random()*4294967296)::bigint,
     jsonb_build_object('nickname',left(p->>'nickname',50),'hero',snap-'bag'-'fish'),'active') RETURNING * INTO r;
  END IF;
  RETURN jsonb_build_object('id',r.id,'seed',r.seed,'hero',r.gear_snapshot->'hero');
 END IF;
 rid:=(p->>'id')::uuid;
 SELECT * INTO STRICT r FROM baba_wall.attempt WHERE id=rid AND member_key=m AND ruleset=1 FOR UPDATE;
 IF op='cancel' AND r.status IN ('active','cancel') THEN
  UPDATE baba_wall.attempt SET status='cancel' WHERE id=rid; RETURN '{}'::jsonb;
 END IF;
 IF op IN ('checkpoint','claim') THEN
  buf:=decode(p->>'hex','hex');
  IF op='checkpoint' THEN PERFORM baba_wall.checkpoint(m,rid,buf); RETURN '{}'::jsonb; END IF;
  IF r.status='won' AND r.controls=buf THEN RETURN jsonb_build_object('ms',r.elapsed_ms); END IF;
  IF r.status<>'active' OR extract(epoch FROM ts-r.started_at)*1000-octet_length(buf)*20 NOT BETWEEN 0 AND 5000
    THEN RAISE EXCEPTION 'bad timing'; END IF;
  UPDATE baba_wall.attempt SET status='checking',received_at=ts,arrival=nextval('baba_wall.arrival_seq'),controls=buf WHERE id=rid;
  RETURN jsonb_build_object('seed',r.seed,'hero',r.gear_snapshot->'hero');
 END IF;
 IF op='resolve' AND r.status='checking' THEN
  UPDATE baba_wall.attempt SET status=CASE WHEN (p->>'success')::boolean THEN 'won' ELSE 'failed' END,
    elapsed_ms=CASE WHEN (p->>'success')::boolean THEN (octet_length(controls)-150)*20 END WHERE id=rid RETURNING * INTO r;
  RETURN jsonb_build_object('ms',r.elapsed_ms);
 END IF;
 RAISE EXCEPTION 'invalid state';
END $function$;
CREATE OR REPLACE FUNCTION public.baba_settle_monthly_rank()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
 today_kst date := (clock_timestamp() at time zone 'Asia/Seoul')::date;
 first_open date;
 current_month date := baba_period.first_day(today_kst);
 contest date; winner record; receipt uuid;
begin
 perform pg_advisory_xact_lock(419882,361);
 select coalesce(baba_period.next_day(max(month_start)),date '2026-12-01') into first_open from baba_rank_closings;
 if exists(
   select 1 from baba_rank_closings c where c.month_start>=date '2026-12-01'
    and (c.month_start<>baba_period.first_day(c.month_start) or c.month_start>=current_month
     or (c.month_start>date '2026-12-01' and not exists(
       select 1 from baba_rank_closings prior where prior.month_start=baba_period.first_day(c.month_start-1))))
 ) then raise exception 'review non-contiguous ranking ledger'; end if;
 if first_open>=current_month then return; end if;
 lock table baba_game_plays_v3 in share mode;
 for contest in with recursive periods(d) as (
   select first_open union all select baba_period.next_day(d) from periods where baba_period.next_day(d)<current_month
  ) select d from periods order by d loop
  insert into baba_rank_closings(month_start) values(contest);
  for winner in
   with best as (
    select distinct on(p.member_id) p.member_id,p.nickname,p.id,p.caught_at,p.weight_kg*100+10*p.length_cm as score
    from baba_landed_fish p
    where p.caught_at>=greatest(contest::timestamp at time zone 'Asia/Seoul',
      coalesce((select since from baba_rank_seasons where month_start=contest),'-infinity'::timestamptz))
    and p.caught_at<baba_period.next_day(contest::date)::timestamp at time zone 'Asia/Seoul'
    order by p.member_id,score desc,p.caught_at,p.id
   ), winners as (
    select *,row_number() over(order by score desc,caught_at,id)::int as place from best order by score desc,caught_at,id limit 5
   )
   select *, baba_raid.rank_coins(true,place) as payout from winners order by member_id
  loop
   receipt:=gen_random_uuid();
   insert into baba_rpg_member_names(member_id,nickname) values(winner.member_id,winner.nickname) on conflict(member_id) do nothing;
   perform baba_rpg_member_grant('monthly-rank',receipt,winner.member_id,today_kst,0,winner.payout);
   insert into baba_rank_prizes(month_start,place,member_id,coins,request_id)
   values(contest,winner.place,winner.member_id,winner.payout,receipt);
  end loop;
 end loop;
end $function$;
COMMIT;
