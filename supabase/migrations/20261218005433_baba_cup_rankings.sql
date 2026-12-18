-- Keep only one personal best per contest. Paid room data expires after 48 hours.
set local lock_timeout = '4s';
create table baba_raid.cup_records (
 kind text not null check(kind in ('bingo','count')),
 member_id text not null,
 nickname text not null,
 best integer not null check (best>0),
 achieved_ms bigint not null,
 seat smallint not null check (seat between 0 and 3),
 primary key(kind, member_id)
);
alter table baba_raid.cup_records enable row level security;
revoke all on baba_raid.cup_records from public,anon,authenticated;
grant select,insert,update on baba_raid.cup_records to service_role;

-- pay_contest has already removed any catch after the server's final cutoff.
-- One tick is 50 ms. The countdown and the settlement grace period are excluded.
create function baba_raid.save_cup_records(p_room uuid)
returns void language sql security invoker set search_path='' as $save$
 with finals as (
  select c.kind,c.start_ms,(c.end_ms-c.start_ms)/50 as cutoff,
    p.member_id,p.nickname,p.seat,p.tick,(p.score->>'lines')::int as lines,
    (p.score->>'count')::int as fish_count,
    (p.score->>'lastCatch')::int as caught,
    (p.score->>'completedAt')::int as completed
  from baba_raid.contests c join baba_raid.contest_players p on p.room_id=c.id
  where c.id=p_room and c.paid and p.played and not p.forfeited
    and (p.score->>'rank')::int between 1 and 4
 )
 insert into baba_raid.cup_records as pb(kind,member_id,nickname,best,achieved_ms,seat)
 select kind,member_id,nickname,
   case when kind='bingo' then completed else fish_count end,
   start_ms+50::bigint*(case when kind='bingo' then completed else caught end),seat
 from finals
 where start_ms is not null and cutoff>0 and (
   (kind='bingo' and lines>=3 and completed between 1 and least(12000,cutoff,tick))
   or (kind='count' and fish_count>0 and caught between 1 and least(2400,cutoff,tick))
 )
 order by member_id
 on conflict (kind,member_id) do update
 set best=excluded.best,achieved_ms=excluded.achieved_ms,nickname=excluded.nickname,seat=excluded.seat
 where (pb.kind='bingo' and excluded.best<pb.best)
    or (pb.kind='count' and excluded.best>pb.best)
    or (excluded.best=pb.best and excluded.achieved_ms<pb.achieved_ms);
$save$;
revoke all on function baba_raid.save_cup_records(uuid) from public,anon,authenticated;
grant execute on function baba_raid.save_cup_records(uuid) to service_role;

create function baba_raid.on_cup_paid() returns trigger
language plpgsql security invoker set search_path='' as $paid$
begin
 perform baba_raid.save_cup_records(new.id);
 return new;
end
$paid$;
revoke all on function baba_raid.on_cup_paid() from public,anon,authenticated;
grant execute on function baba_raid.on_cup_paid() to service_role;
create trigger cup_paid after update of paid on baba_raid.contests
 for each row when (new.paid and not old.paid) execute function baba_raid.on_cup_paid();

-- Include any completed contests still present at the time of deployment.
select baba_raid.save_cup_records(c.id) from baba_raid.contests c where c.paid;

create function public.baba_cup_rankings(p_member text)
returns jsonb language sql stable security invoker set search_path='' as $ranks$
 with ranked as (
  select r.*,row_number() over(partition by kind order by
     case when kind='bingo' then best else -best end,
     achieved_ms,seat,member_id) as place
  from baba_raid.cup_records r
 ), shown as (
  select r.kind,r.place,r.member_id=p_member as mine,
   jsonb_build_object('rank',r.place,'name',coalesce(nullif(n.nickname,''),nullif(r.nickname,''),'회원'),
     case when r.kind='bingo' then 'ticks' else 'count' end,r.best) as item
  from ranked r left join public.baba_rpg_member_names n on n.member_id=r.member_id
  where r.place<=10 or r.member_id=p_member
 )
 select jsonb_object_agg(m.kind,jsonb_build_object(
  'top',coalesce((select jsonb_agg(s.item order by s.place) from shown s
                   where s.kind=m.kind and s.place<=10),'[]'::jsonb),
  'mine',(select s.item from shown s where s.kind=m.kind and s.mine)
 )) from (values('bingo'),('count')) m(kind);
$ranks$;
revoke all on function public.baba_cup_rankings(text) from public,anon,authenticated;
grant execute on function public.baba_cup_rankings(text) to service_role;
