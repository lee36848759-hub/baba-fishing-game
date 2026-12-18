-- A separate queue. No writes to the three-person raid or to RPG inventory.
create table baba_raid.contests (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('bingo','count')),
 seed bigint not null default floor(random()*4294967296)::bigint,
 created_ms bigint not null,
 start_ms bigint,
 end_ms bigint,
 close_ms bigint,
 paid boolean not null default false
);
create table baba_raid.contest_players (
 room_id uuid not null references baba_raid.contests(id) on delete cascade,
 member_id text not null,
 seat smallint not null check(seat between 0 and 3),
 nickname text not null,
 hero text not null,
 profile_rev bigint not null,
 kit jsonb,
 upgrade_xp jsonb,
 charged_at timestamptz,
 played boolean not null default false,
 events jsonb not null default '[]',
 seen_ms bigint not null,
 forfeited boolean not null default false,
 tick integer not null default 0 check(tick between 0 and 12000),
 checkpoint jsonb,
 score jsonb not null default '{"count":0,"lines":0,"marked":[],"completedAt":null,"lastCatch":0}',
 primary key(room_id,member_id),
 unique(room_id,seat)
);
create index contest_presence on baba_raid.contest_players(member_id,room_id);
create index contest_queue on baba_raid.contests(kind,created_ms) where start_ms is null;
alter table baba_raid.contests enable row level security;
alter table baba_raid.contest_players enable row level security;
revoke all on baba_raid.contests,baba_raid.contest_players from public,anon,authenticated;
grant select,insert,update,delete on baba_raid.contests,baba_raid.contest_players to service_role;


-- Count real contest starts in the same reset window without inventing fish,
-- catches, journal records or ordinary plays.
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
  ) + (
    select count(*)::integer from baba_raid.contest_players cp
    where cp.member_id=p_member and cp.charged_at>=greatest(q.starts_at,coalesce(q.reset_at,q.starts_at))
      and cp.charged_at<=p_at
  ), q.generation
  from quota_round q
$function$;

-- Payout runs once, including when the entire party disconnects. A player
-- switch moves the shared wallet but XP still belongs to the entered hero.
create function baba_raid.pay_contest(p_id uuid) returns void
language plpgsql security invoker set search_path='' as $fn$
declare
 r baba_raid.contests;
 rec record;
 prize integer;
 amount bigint;
 stock text;
 body jsonb;
 path text[];
 cutoff integer;
begin
 select * into r from baba_raid.contests where id=p_id for update;
 if r.id is null or r.paid or r.close_ms is null or r.close_ms>floor(extract(epoch from clock_timestamp())*1000) then return;end if;
 cutoff:=(r.end_ms-r.start_ms)/50;
 -- Earlier bingo receipts can arrive during the final network grace period.
 -- Roll every participant's fish and sale value back to the true finish tick.
 update baba_raid.contest_players p set score=coalesce((
  select e from jsonb_array_elements(p.events) e where (e->>'lastCatch')::integer<=cutoff
   order by (e->>'lastCatch')::integer desc limit 1),
  '{"count":0,"lines":0,"marked":[],"completedAt":null,"lastCatch":0,"coins":0}'::jsonb)
  where p.room_id=p_id and (p.score->>'lastCatch')::int>cutoff;
 for rec in select p.member_id from baba_raid.contest_players p where p.room_id=p_id order by 1 loop
  perform pg_advisory_xact_lock(hashtextextended(rec.member_id,311));
 end loop;
 for rec in
  select p.*,row_number() over(order by
    (p.score->>'completedAt')::int asc nulls last,
    (p.score->>'lines')::int desc,
    case when r.kind='bingo' then jsonb_array_length(p.score->'marked') else (p.score->>'count')::int end desc,
    (p.score->>'lastCatch')::int,p.seat) as place
   from baba_raid.contest_players p where p.room_id=p_id and not p.forfeited and p.played
 loop
  prize:=4-rec.place;
  amount:=coalesce((rec.score->>'coins')::bigint,0);
  select state into strict body from public.baba_rpg_profiles where member_id=rec.member_id for update;
  stock:=body->>'active';
  if body#>array['crew',rec.hero] is null or body#>array['crew',stock] is null then raise exception 'CONTEST_PROFILE';end if;
  path:=array['crew',rec.hero,'xp'];
  body:=jsonb_set(body,path,to_jsonb(coalesce((body#>>path)::bigint,0)+prize));
  path:=array['crew',stock,'coins'];
  body:=jsonb_set(body,path,to_jsonb(coalesce((body#>>path)::bigint,0)+amount));
  update public.baba_rpg_profiles set state=body,revision=revision+1 where member_id=rec.member_id;
  update baba_raid.contest_players p set score=p.score||jsonb_build_object('rank',rec.place,'xp',prize,'coins',amount,
    'winner',rec.place=1 and (case when r.kind='bingo' then (p.score->>'lines')::int>=3 else (p.score->>'count')::int>0 end))
   where p.room_id=p_id and p.member_id=rec.member_id;
 end loop;
 update baba_raid.contest_players p set checkpoint=null,events='[]',kit=null,
  score=case when p.forfeited or not p.played then p.score||'{"rank":null,"winner":false,"xp":0,"coins":0}'::jsonb else p.score end
  where p.room_id=p_id;
 update baba_raid.contests set paid=true where id=p_id;
end
$fn$;
revoke all on function baba_raid.pay_contest(uuid) from public,anon,authenticated;
grant execute on function baba_raid.pay_contest(uuid) to service_role;

-- Backstop for matches with no remaining online participants.
create function baba_raid.finish_contests() returns void
language plpgsql security invoker set search_path='' as $fn$
declare
 rid uuid;
 ts bigint:=floor(extract(epoch from clock_timestamp())*1000);
begin
 for rid in select id from baba_raid.contests where not paid and close_ms<=ts order by id for update skip locked loop
  begin perform baba_raid.pay_contest(rid);
  exception when others then raise warning 'contest payout retry % %',rid,sqlstate;end;
 end loop;
 delete from baba_raid.contests where paid and close_ms<ts-172800000;
 delete from baba_raid.contests r where r.start_ms is null and not exists
  (select 1 from baba_raid.contest_players p where p.room_id=r.id and p.seen_ms>=ts-120000);
end
$fn$;
revoke all on function baba_raid.finish_contests() from public,anon,authenticated;
select cron.schedule('baba-four-fishing-settle','* * * * *','select baba_raid.finish_contests()');

-- Only the authenticated game worker can run this RPC. It passes verified
-- checkpoints, never client-supplied points. Row locks serialize the last seat
-- and first bingo, and tick guards reject replays from another tab.
create function public.baba_contest(p_member text,p_op text,p_room uuid,p_args jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $fn$
declare
 r baba_raid.contests;
 me baba_raid.contest_players;
 ts bigint;
 finish bigint;
 pos integer;
 participant record;
 stamp timestamptz;
 profile public.baba_rpg_profiles;
 k text;
 people jsonb;
 ok boolean:=false;
begin
 if p_member is null or p_member='' or p_op is null or p_op not in ('join','resume','read','save','leave') then
  raise exception 'invalid contest operation';
 end if;
 if p_op='join' then perform pg_advisory_xact_lock(740073201); end if;
 ts:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 if p_op='join' then
  if coalesce(p_args->>'mode','') not in ('count','bingo') then raise exception 'invalid mode';end if;
  -- Stale waiting seats are reusable. Finished snapshots expire on the next admission.
  if not exists(select 1 from public.baba_rpg_profiles b where b.member_id=p_member
    and b.revision=(p_args->>'revision')::bigint and b.state->>'active'=p_args->>'hero') then
   raise exception 'CONTEST_PROFILE_CHANGED';end if;
  if (select used from public.baba_v335_quota(p_member,statement_timestamp()))>=public.baba_rpg_daily_limit(p_member,statement_timestamp())
   then raise exception 'CONTEST_TICKETS';end if;
  delete from baba_raid.contest_players p using baba_raid.contests a
   where p.room_id=a.id and a.start_ms is null and p.seen_ms<ts-30000;
  delete from baba_raid.contests a where a.start_ms is null and not exists
   (select 1 from baba_raid.contest_players p where p.room_id=a.id);
 end if;
 if p_op in ('join','resume') then
  select x.* into r from baba_raid.contests x join baba_raid.contest_players p on p.room_id=x.id
   where p.member_id=p_member and not p.forfeited and (x.close_ms>ts or (x.start_ms is null and p.seen_ms>=ts-30000))
   order by x.created_ms desc limit 1 for update of x;
  if r.id is null and p_op='join' then
   select x.* into r from baba_raid.contests x where x.kind=p_args->>'mode' and x.start_ms is null
    order by x.created_ms limit 1 for update;
   if r.id is null then
    insert into baba_raid.contests(kind,created_ms) values(p_args->>'mode',ts) returning * into r;
   end if;
   select n into pos from generate_series(0,3) n where not exists
    (select 1 from baba_raid.contest_players p where p.room_id=r.id and p.seat=n) order by n limit 1;
   insert into baba_raid.contest_players(room_id,member_id,seat,nickname,seen_ms,profile_rev,hero,kit,upgrade_xp)
    values(r.id,p_member,pos,left(p_args->>'name',50),ts,(p_args->>'revision')::bigint,p_args->>'hero',p_args->'kit',p_args->'xp');
   if (select count(*) from baba_raid.contest_players p where p.room_id=r.id)=4 then
    -- Take the same locks in the same order as ordinary casts. A lobby
    -- never reserves a ticket. Recheck all four before a single atomic debit.
    for participant in select * from baba_raid.contest_players where room_id=r.id order by member_id loop
     perform pg_advisory_xact_lock(hashtextextended(participant.member_id,311));
    end loop;
    perform pg_advisory_xact_lock_shared(419882,335);
    for participant in select * from baba_raid.contest_players where room_id=r.id order by member_id loop
     perform pg_advisory_xact_lock(hashtextextended(participant.member_id,3));
    end loop;
    stamp:=clock_timestamp();
    ts:=floor(extract(epoch from stamp)*1000);
    for participant in select * from baba_raid.contest_players where room_id=r.id order by member_id loop
     select * into profile from public.baba_rpg_profiles b where b.member_id=participant.member_id for update;
     if profile.revision is distinct from participant.profile_rev or participant.seen_ms<ts-30000 or
       (select used from public.baba_v335_quota(participant.member_id,stamp))>=public.baba_rpg_daily_limit(participant.member_id,stamp) then
      delete from baba_raid.contest_players p where p.room_id=r.id and p.member_id=participant.member_id;
     end if;
    end loop;
    if (select count(*) from baba_raid.contest_players p where p.room_id=r.id)=4 then
     for participant in select * from baba_raid.contest_players p where p.room_id=r.id and jsonb_typeof(p.upgrade_xp)='object' loop
      select * into strict profile from public.baba_rpg_profiles b where b.member_id=participant.member_id;
      for k in select jsonb_object_keys(participant.upgrade_xp) loop
       profile.state:=jsonb_set(profile.state,array['crew',k,'xp'],participant.upgrade_xp->k);
      end loop;
      update public.baba_rpg_profiles b set state=jsonb_set(profile.state,'{xpCurveVersion}','5'),revision=b.revision+1 where b.member_id=participant.member_id;
     end loop;
     update baba_raid.contest_players p set charged_at=stamp,upgrade_xp=null where p.room_id=r.id;
     finish:=ts+6000+case when r.kind='bingo' then 600000 else 120000 end;
    update baba_raid.contests x set start_ms=ts+6000,end_ms=finish,close_ms=finish+3000 where x.id=r.id returning * into r;
    end if;
   end if;
  end if;
 else
  select x.* into r from baba_raid.contests x where x.id=p_room and exists
   (select 1 from baba_raid.contest_players p where p.room_id=x.id and p.member_id=p_member) for update;
 end if;
 if r.id is null then return jsonb_build_object('now',ts);end if;
 ts:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 select p.* into me from baba_raid.contest_players p where p.room_id=r.id and p.member_id=p_member;
 if me.member_id is null or me.forfeited then return jsonb_build_object('now',ts);end if;
 if p_op='leave' then
  if r.start_ms is null then
   delete from baba_raid.contest_players p where p.room_id=r.id and p.member_id=p_member;
  elsif ts<r.end_ms then
   update baba_raid.contest_players p set forfeited=true,checkpoint=null where p.room_id=r.id and p.member_id=p_member;
  end if;
  return jsonb_build_object('now',ts);
 end if;
 if r.start_ms is null then
  if me.seen_ms<ts-30000 then return jsonb_build_object('now',ts); end if;
  update baba_raid.contest_players p set seen_ms=ts where p.room_id=r.id and p.member_id=p_member;
 elsif p_op='save' and ts>=r.start_ms and ts<r.close_ms and me.tick=(p_args->>'from')::int
   and (p_args->>'to')::int>me.tick and (p_args->>'to')::int<=least(ts-r.start_ms,r.end_ms-r.start_ms)/50
   and (p_args#>>'{checkpoint,t}')::int=(p_args->>'to')::int then
  update baba_raid.contest_players p set seen_ms=ts,tick=(p_args->>'to')::int,
    checkpoint=p_args->'checkpoint',score=p_args->'score',
    played=p.played or coalesce((p_args->>'played')::boolean,false),
    events=p.events||coalesce(p_args->'events','[]'::jsonb)
   where p.room_id=r.id and p.member_id=p_member returning * into me;
  ok:=true;
  if r.kind='bingo' and (me.score->>'completedAt')::int between 1 and me.tick then
   finish:=r.start_ms+50*(me.score->>'completedAt')::int;
   update baba_raid.contests x set end_ms=least(x.end_ms,finish),
    close_ms=least(x.close_ms,greatest(ts+1200,finish+3000)) where x.id=r.id returning * into r;
  end if;
 end if;
 if ts>=r.close_ms and not r.paid then
  perform baba_raid.pay_contest(r.id);
  me.checkpoint:=null;me.kit:=null;
 end if;
 select jsonb_agg(jsonb_build_object('seat',p.seat,'name',p.nickname,'forfeit',p.forfeited)||p.score order by p.seat)
  into people from baba_raid.contest_players p where p.room_id=r.id and (r.start_ms is not null or p.seen_ms>=ts-30000);
 return jsonb_build_object('id',r.id,'now',ts,'start',r.start_ms,'end',r.end_ms,
  'mode',r.kind,'seed',r.seed,'kit',me.kit,'players',people,'seat',me.seat,'ack',me.tick,'accepted',ok,
  'state',case when r.start_ms is null then 'waiting' when ts>=r.close_ms then 'done' else 'playing' end,
  'snapshot',case when ok then null else me.checkpoint end);
end
$fn$;
revoke all on function public.baba_contest(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.baba_contest(text,text,uuid,jsonb) to service_role;
