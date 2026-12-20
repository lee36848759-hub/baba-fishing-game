-- Change the existing KST season. The scheduler remains the sole closer.
set local lock_timeout='4s';
-- Contests expire after 48 hours. Keep a separate personal best for each
-- Korean settlement month, including slower results after an earlier month.
lock table baba_raid.contests in share row exclusive mode;

create table if not exists baba_raid.cup_month_records (
 month_start date not null check (extract(day from month_start)=1),
 kind text not null check (kind in ('bingo','count')),
 member_id text not null,
 nickname text,
 best integer not null check (best>0),
 achieved_ms bigint not null,
 seat smallint not null check (seat between 0 and 3),
 primary key(month_start,kind,member_id)
);
alter table baba_raid.cup_month_records enable row level security;
revoke all on baba_raid.cup_month_records from public,anon,authenticated,service_role;
grant select,insert,update on baba_raid.cup_month_records to service_role;

-- Seed only the opening season. No earlier month's scores are carried over.
insert into baba_raid.cup_month_records(month_start,kind,member_id,nickname,best,achieved_ms,seat)
select d.month_start,r.kind,r.member_id,r.nickname,r.best,r.achieved_ms,r.seat
from baba_raid.cup_records r
cross join lateral (select date_trunc('month',to_timestamp(r.achieved_ms/1000.0)
                           at time zone 'Asia/Seoul')::date as month_start) d
where d.month_start=date_trunc('month',statement_timestamp() at time zone 'Asia/Seoul')::date
on conflict(month_start,kind,member_id) do nothing;

-- The closer takes the exclusive monthly lock before any player locks.
-- Match that order as part of the existing, atomic paid transition.
do $cup_lock$
declare
 src text:=pg_get_functiondef('baba_raid.pay_contest(uuid)'::regprocedure);
 guard constant text:='perform pg_advisory_xact_lock_shared(419882,361);';
 anchor constant text:='cutoff:=(r.end_ms-r.start_ms)/50;';
begin
 if strpos(src,guard)=0 then
  if cardinality(string_to_array(src,anchor))<>2
     or strpos(src,anchor)>=strpos(src,'perform pg_advisory_xact_lock(hashtextextended(rec.member_id,311))') then
   raise exception 'Unexpected Baba Cup settlement lock order';
  end if;
  execute replace(src,anchor,guard||chr(10)||' '||anchor);
 end if;
end
$cup_lock$;

-- The paid trigger runs once per room. A match straddling midnight is entered
-- in its settlement month. The achievement tick still determines tie order.
create or replace function baba_raid.save_cup_records(p_room uuid)
returns void language sql security invoker set search_path=pg_catalog
as $cup_record$
 with period as materialized (
  select date_trunc('month',clock_timestamp() at time zone 'Asia/Seoul')::date as month_start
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
$cup_record$;
revoke all on function baba_raid.save_cup_records(uuid) from public,anon,authenticated;
grant execute on function baba_raid.save_cup_records(uuid) to service_role;

-- Shared by the client leaderboard and the monthly prize closer.
create or replace function baba_raid.cup_month_winners(p_month date,p_mode text)
returns table(member_id text,nickname text,metric bigint,place bigint)
language sql stable security invoker set search_path=pg_catalog
as $cup_winners$
 select r.member_id,coalesce(nullif(n.nickname,''),nullif(r.nickname,''),'회원'),r.best::bigint,
        row_number() over(order by case when r.kind='bingo' then r.best else -r.best end,
                          r.achieved_ms,r.seat,r.member_id)
 from baba_raid.cup_month_records r
 left join public.baba_rpg_member_names n on n.member_id=r.member_id
 where r.month_start=p_month and r.kind=p_mode
$cup_winners$;
revoke all on function baba_raid.cup_month_winners(date,text) from public,anon,authenticated;
grant execute on function baba_raid.cup_month_winners(date,text) to service_role;

create or replace function public.baba_cup_rankings(p_member text)
returns jsonb language sql stable security invoker set search_path=pg_catalog
as $cup_board$
 with modes(kind) as (values ('bingo'::text),('count'::text)), shown as (
  select m.kind,r.place,r.member_id=p_member as mine,
   jsonb_build_object('rank',r.place,'name',r.nickname,
     case when m.kind='bingo' then 'ticks' else 'count' end,r.metric) as item
  from modes m cross join lateral baba_raid.cup_month_winners(
   date_trunc('month',statement_timestamp() at time zone 'Asia/Seoul')::date,m.kind) r
  where r.place<=10 or r.member_id=p_member
 )
 select jsonb_object_agg(m.kind,jsonb_build_object(
  'top',coalesce((select jsonb_agg(s.item order by s.place) from shown s
                   where s.kind=m.kind and s.place<=10),'[]'::jsonb),
  'mine',(select s.item from shown s where s.kind=m.kind and s.mine)
 )) from modes m
$cup_board$;
revoke all on function public.baba_cup_rankings(text) from public,anon,authenticated;
grant execute on function public.baba_cup_rankings(text) to service_role;

-- Both Dark Sea boards and prize grants use the same set of finished runs.
-- Match the existing journal data without expiring discoveries or badges.
create or replace function baba_raid.dark_month_winners(p_month date,p_mode text)
returns table(member_id text,nickname text,metric bigint,place bigint)
language sql stable security invoker set search_path=pg_catalog
as $dark_month$
  with bounds as (
    select date_trunc('month',p_month::timestamp) as month_start
  ), runs as (
    select p.member_id,p.nickname,p.caught_at,p.id,
           case p_mode when 'six' then p.dark_six_ticks::bigint
                       when 'count' then jsonb_array_length(p.dark_catches)::bigint end as metric
    from public.baba_game_plays_v3 p cross join bounds b
    where p.location='darkSea'
      and p.caught_at>=b.month_start at time zone 'Asia/Seoul'
      and p.caught_at<(b.month_start+interval '1 month') at time zone 'Asia/Seoul'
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
$dark_month$;
revoke all on function baba_raid.dark_month_winners(date,text) from public,anon,authenticated;
grant execute on function baba_raid.dark_month_winners(date,text) to service_role;

create or replace function public.baba_journal_with_dark_times(p_member text)
returns jsonb language sql stable security invoker set search_path=pg_catalog
as $dark_journal$
  with period as (
    select date_trunc('month',statement_timestamp() at time zone 'Asia/Seoul')::date as month_start
  ), times as (
    select w.* from period p cross join lateral baba_raid.dark_month_winners(p.month_start,'six') w
  ), counts as (
    select w.* from period p cross join lateral baba_raid.dark_month_winners(p.month_start,'count') w
  )
  select public.baba_journal(p_member) || jsonb_build_object(
    'darkMonth',(select to_char(month_start,'YYYY-MM') from period),
    'darkSix',jsonb_build_object(
      'top',coalesce((select jsonb_agg(jsonb_build_object('place',place,'ticks',metric,'nickname',nickname)
                          order by place) from times where place<=10),'[]'::jsonb),
      'mine',(select jsonb_build_object('place',place,'ticks',metric) from times where member_id=p_member)),
    'darkCount',jsonb_build_object(
      'top',coalesce((select jsonb_agg(jsonb_build_object('place',place,'count',metric,'nickname',nickname)
                          order by place) from counts where place<=10),'[]'::jsonb),
      'mine',(select jsonb_build_object('place',place,'count',metric) from counts where member_id=p_member))
  )
$dark_journal$;
revoke all on function public.baba_journal_with_dark_times(text) from public,anon,authenticated;
grant execute on function public.baba_journal_with_dark_times(text) to service_role;

-- Align the close/member lock order with the Ocean finish RPC. A run finishing
-- at a month boundary is either visible to that close or stamped in the new month.
do $dark_close$
declare
  current_def text := pg_get_functiondef('public.baba_dark_finish(text,bigint,jsonb,uuid,jsonb)'::regprocedure);
  member_lock constant text := 'perform pg_advisory_xact_lock(hashtextextended(m,311));';
  close_lock constant text := 'perform pg_advisory_xact_lock_shared(419882,361);';
begin
  if strpos(current_def,close_lock)=0 then
    if cardinality(string_to_array(current_def,member_lock))<>2 then
      raise exception 'Unexpected Dark Sea finish lock order';
    end if;
    execute replace(current_def,member_lock,close_lock||E'\n  '||member_lock);
  end if;
end
$dark_close$;

-- Existing attempts remain the source of quota charges. Previously completed
-- runs have no replay duration and are never given an invented score.
create table if not exists baba_raid.kuwa_successes (
  member_id text not null,
  run_id uuid not null,
  finish_id uuid not null,
  nickname text not null,
  shot_ms integer not null check(shot_ms between 1200 and 29999),
  finished_at timestamptz not null,
  primary key(member_id,run_id),
  unique(member_id,finish_id),
  foreign key(member_id,run_id) references baba_raid.kuwa_attempts(member_id,request_id),
  check(run_id<>finish_id)
);
alter table baba_raid.kuwa_successes enable row level security;
revoke all on baba_raid.kuwa_successes from public,anon,authenticated,service_role;
grant select,insert on baba_raid.kuwa_successes to service_role;
create index if not exists baba_kuwa_month_idx on baba_raid.kuwa_successes(finished_at,member_id);

-- Only the authenticated function supplies the outcome and the fifth fruit's
-- time, after re-running KuwaFlight.evaluate with the original seed.
create or replace function public.baba_kuwa_finish(
  m text,n text,rev bigint,body jsonb,id uuid,payload jsonb,p_run uuid,p_ms integer
) returns jsonb language plpgsql security invoker set search_path=pg_catalog
as $kuwa_finish$
declare
  receipt jsonb;
  original jsonb;
  actual bigint;
  hero text;
  run jsonb;
  charged timestamptz;
  finished timestamptz;
  result text:=payload->>'crafted';
  fruit bigint;
  next_state jsonb;
begin
  if nullif(m,'') is null or id is null or p_run is null or id=p_run then
    raise exception 'INVALID_OR_EXPIRED_PLAY';
  end if;
  perform pg_advisory_xact_lock_shared(419882,361);
  perform pg_advisory_xact_lock(hashtextextended(m,311));
  select r.result into receipt from public.baba_rpg_receipts r
    where r.member_id=m and r.action='rpg' and r.request_id=baba_kuwa_finish.id;
  if found then return receipt; end if;

  select p.revision,p.state into actual,original from public.baba_rpg_profiles p
    where p.member_id=m for update;
  if not found then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;
  if actual is distinct from rev then raise exception 'RPG_CONFLICT'; end if;
  hero:=original->>'active';
  run:=original->'crew'->hero->'kuwaRun';
  if nullif(hero,'') is null or body->>'active' is distinct from hero
     or run->>'id' is distinct from p_run::text or nullif(run->>'seed','') is null
     or jsonb_typeof(run->'at') is distinct from 'number'
     or jsonb_typeof(original->'crew'->hero->'bag') is distinct from 'object'
     or jsonb_typeof(body->'crew'->hero->'bag') is distinct from 'object'
     or (body->'crew'->hero) ? 'kuwaRun'
     or result is null or result not in ('kuwaFruit','flock','empty','timeout')
     or (result='kuwaFruit') is distinct from (p_ms is not null) then
    raise exception 'INVALID_OR_EXPIRED_PLAY';
  end if;
  select a.charged_at into charged
  from baba_raid.kuwa_attempts a
  join public.baba_rpg_receipts r on r.member_id=a.member_id and r.request_id=a.request_id
    and r.action='rpg' and r.result->>'crafted'=run->>'seed'
  where a.member_id=m and a.request_id=p_run;
  if not found then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;

  -- Persist only the allowed change. A failure consumes the run but gives no
  -- fruit. A winning fifth shot must follow at least four 300 ms reloads.
  finished:=clock_timestamp();
  next_state:=original #- array['crew',hero,'kuwaRun'];
  fruit:=coalesce((original->'crew'->hero->'bag'->>'kuwaFruit')::bigint,0);
  if result='kuwaFruit' then
    if p_ms not between 1200 and 29999
       or finished<charged+(p_ms-120)*interval '1 millisecond'
       or statement_timestamp()>charged+interval '45 seconds'
       or fruit not between 0 and 9007199254740986 then
      raise exception 'INVALID_OR_EXPIRED_PLAY';
    end if;
    fruit:=fruit+5;
    next_state:=jsonb_set(next_state,array['crew',hero,'bag','kuwaFruit'],to_jsonb(fruit));
  end if;
  if coalesce((body->'crew'->hero->'bag'->>'kuwaFruit')::bigint,0)<>fruit then
    raise exception 'INVALID_OR_EXPIRED_PLAY';
  end if;

  receipt:=public.baba_rpg_commit(m,n,rev,next_state,'rpg',id,payload);
  if result='kuwaFruit' then
    insert into baba_raid.kuwa_successes(member_id,run_id,finish_id,nickname,shot_ms,finished_at)
    values(m,p_run,id,coalesce(nullif(n,''),'회원'),p_ms,finished);
  end if;
  return receipt;
end
$kuwa_finish$;
revoke all on function public.baba_kuwa_finish(text,text,bigint,jsonb,uuid,jsonb,uuid,integer) from public,anon,authenticated;
grant execute on function public.baba_kuwa_finish(text,text,bigint,jsonb,uuid,jsonb,uuid,integer) to service_role;

create or replace function baba_raid.kuwa_month_winners(p_month date)
returns table(member_id text,nickname text,metric bigint,place bigint)
language sql stable security invoker set search_path=pg_catalog
as $kuwa_month$
  with bounds as (
    select date_trunc('month',p_month::timestamp) as month_start
  ), best as (
    select distinct on (s.member_id) s.*
    from baba_raid.kuwa_successes s cross join bounds b
    where s.finished_at>=b.month_start at time zone 'Asia/Seoul'
      and s.finished_at<(b.month_start+interval '1 month') at time zone 'Asia/Seoul'
    order by s.member_id,s.shot_ms,s.finished_at,s.finish_id
  )
  select b.member_id,coalesce(nullif(n.nickname,''),nullif(b.nickname,''),'회원'),
    b.shot_ms::bigint,row_number() over(order by b.shot_ms,b.finished_at,b.finish_id,b.member_id)
  from best b left join public.baba_rpg_member_names n on n.member_id=b.member_id
$kuwa_month$;
revoke all on function baba_raid.kuwa_month_winners(date) from public,anon,authenticated;
grant execute on function baba_raid.kuwa_month_winners(date) to service_role;


-- Ranking panels and prize calculation share the event standings. Public
-- clients see only display names, numbers and whether the row is theirs.
create or replace function baba_raid.event_standings(p_month date,p_event text)
returns table(member_id text,nickname text,metric numeric,place bigint,fish_count integer)
language sql stable security invoker set search_path=pg_catalog
as $standings$
 select w.member_id,coalesce(nullif(n.nickname,''),w.nickname),w.kg,w.place,w.fish_count
 from baba_raid.ocean_winners(p_month) w left join public.baba_rpg_member_names n on n.member_id=w.member_id
 where p_event='ocean'
 union all
 select w.member_id,w.nickname,w.metric::numeric,w.place,null::integer
 from baba_raid.dark_month_winners(p_month,case p_event when 'darkSix' then 'six' else 'count' end) w
 where p_event in ('darkSix','darkCount')
 union all
 select w.member_id,w.nickname,w.metric::numeric,w.place,null::integer
 from baba_raid.cup_month_winners(p_month,case p_event when 'cupBingo' then 'bingo' else 'count' end) w
 where p_event in ('cupBingo','cupCount')
 union all
 select w.member_id,w.nickname,w.metric::numeric,w.place,null::integer
 from baba_raid.kuwa_month_winners(p_month) w where p_event='kuwa'
$standings$;
revoke all on function baba_raid.event_standings(date,text) from public,anon,authenticated;
grant execute on function baba_raid.event_standings(date,text) to service_role;

create or replace function public.baba_mini_rank(p_member text,p_event text)
returns jsonb language sql stable security invoker set search_path=pg_catalog
as $board$
 with period as (
  select date_trunc('month',statement_timestamp() at time zone 'Asia/Seoul')::date as month_start
 ), standings as (
  select s.nickname,s.metric,s.place,s.fish_count,s.member_id=p_member as mine
  from period d cross join lateral baba_raid.event_standings(d.month_start,p_event) s
 )
 select jsonb_build_object(
  'month',(select to_char(month_start,'YYYY-MM') from period),
  'rows',coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('rank',place,'nickname',nickname,
     'metric',metric,'mine',mine,'count',fish_count)) order by place) filter(where place<=100),'[]'::jsonb),
  'rank',max(place) filter(where mine),'best',coalesce(max(metric) filter(where mine),0)
 ) from standings
$board$;
revoke all on function public.baba_mini_rank(text,text) from public,anon,authenticated;
grant execute on function public.baba_mini_rank(text,text) to service_role;

-- Keep the published overall and ocean ledgers. The other five categories
-- have a distinct place and winner per event, and are never paid on a read.
create table if not exists baba_raid.mini_prizes (
 month_start date not null references public.baba_rank_closings(month_start),
 event_key text not null check(event_key in ('darkSix','darkCount','cupBingo','cupCount','kuwa')),
 place smallint not null check(place between 1 and 5),
 member_id text not null,
 metric numeric not null check(metric>0),
 coins integer not null check(coins>0),
 request_id uuid not null unique,
 primary key(month_start,event_key,place),
 unique(month_start,event_key,member_id)
);
alter table baba_raid.mini_prizes enable row level security;
revoke all on baba_raid.mini_prizes from public,anon,authenticated,service_role;

create or replace function baba_raid.rank_coins(is_overall boolean,position_no integer)
returns integer language sql immutable strict security invoker set search_path=pg_catalog
as $coins$
 select (case when is_overall then array[3000000,1500000,1000000,500000,500000]
              else array[1000000,500000,300000,100000,50000] end)[position_no]
$coins$;
revoke all on function baba_raid.rank_coins(boolean,integer) from public,anon,authenticated,service_role;

-- Change only the schedule of amounts. Preserve existing season cutoffs,
-- advisory locks, season catch-up, payment calls and historical ledger rows.
do $awards$
declare
 overall text:=pg_get_functiondef('public.baba_settle_monthly_rank()'::regprocedure);
 ocean text:=pg_get_functiondef('baba_raid.pay_ocean_prizes()'::regprocedure);
 old_top text:='(array[100000,50000,30000,20000,10000])[place]';
 old_sea text:='(array[100000,70000,50000,30000,20000])[winner.place::integer]';
 new_top text:='baba_raid.rank_coins(true,place)';
 new_sea text:='baba_raid.rank_coins(false,winner.place::integer)';
begin
 if strpos(overall,new_top)=0 then
  if cardinality(string_to_array(overall,old_top))<>2 then raise exception 'Unexpected overall amount schedule'; end if;
  execute replace(overall,old_top,new_top);
 end if;
 if strpos(ocean,new_sea)=0 then
  if cardinality(string_to_array(ocean,old_sea))<>2 then raise exception 'Unexpected ocean amount schedule'; end if;
  execute replace(ocean,old_sea,new_sea);
 end if;
end
$awards$;

create or replace function baba_raid.pay_mini_prizes()
returns trigger language plpgsql security invoker set search_path=pg_catalog
as $prizes$
declare winner record; receipt uuid; amount integer;
begin
 for winner in
  select e.event_key,w.* from unnest(array['darkSix','darkCount','cupBingo','cupCount','kuwa']) as e(event_key)
   cross join lateral baba_raid.event_standings(new.month_start,e.event_key) w
   where w.place<=5 order by w.member_id,e.event_key
 loop
  amount:=baba_raid.rank_coins(false,winner.place::integer);
  receipt:=gen_random_uuid();
  insert into public.baba_rpg_member_names(member_id,nickname)
   values(winner.member_id,winner.nickname) on conflict(member_id) do nothing;
  perform public.baba_rpg_member_grant('monthly-'||winner.event_key,receipt,winner.member_id,
   (clock_timestamp() at time zone 'Asia/Seoul')::date,0,amount);
  insert into baba_raid.mini_prizes(month_start,event_key,place,member_id,metric,coins,request_id)
   values(new.month_start,winner.event_key,winner.place,winner.member_id,winner.metric,amount,receipt);
 end loop;
 return new;
end
$prizes$;
revoke all on function baba_raid.pay_mini_prizes() from public,anon,authenticated,service_role;
create or replace trigger baba_pay_mini_prizes after insert on public.baba_rank_closings
 for each row execute function baba_raid.pay_mini_prizes();
