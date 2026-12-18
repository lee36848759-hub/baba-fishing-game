-- Only the authenticated worker may write one verified replay per seat.
set local lock_timeout = '4s';
-- Do not switch transport while an older lobby or game is active.
do $check$
begin
 perform pg_advisory_xact_lock(740073201);
 if exists(select 1 from baba_raid.contests c join baba_raid.contest_players p on p.room_id=c.id
    where not c.paid and (c.start_ms is not null or p.seen_ms>=floor(extract(epoch from clock_timestamp())*1000)-30000)) then
  raise exception 'CUP_ACTIVE_MATCH';
 end if;
end
$check$;
create or replace function public.baba_contest(p_member text,p_op text,p_room uuid,p_args jsonb)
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
 if p_member is null or p_member='' or p_op is null or p_op not in ('join','resume','read','submit','leave') then
  raise exception 'invalid contest operation';
 end if;
 if p_op='join' then perform pg_advisory_xact_lock(740073201); end if;
 ts:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 if p_op='join' then
  if p_args->>'batch' is distinct from '1' then raise exception 'CONTEST_UPDATE_REQUIRED';end if;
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
    update baba_raid.contests x set start_ms=ts+6000,end_ms=finish,close_ms=finish+9000 where x.id=r.id returning * into r;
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
 elsif p_op='submit' and ts>=r.start_ms and ts<r.close_ms and me.tick=0
   and (p_args->>'to')::int between 1 and least((ts-r.start_ms)/50,case when r.kind='bingo' then 12000 else 2400 end)
   and (
    -- Everyone can submit once time is up or another angler has ended the game.
    (ts>=r.end_ms and (p_args->>'to')::int>=(r.end_ms-r.start_ms)/50)
    or (r.kind='bingo' and (p_args#>>'{score,lines}')::int>=3
         and (p_args#>>'{score,completedAt}')::int between 1 and (p_args->>'to')::int)
   ) then
  update baba_raid.contest_players p set seen_ms=ts,tick=(p_args->>'to')::int,
    checkpoint=null,score=p_args->'score',played=coalesce((p_args->>'played')::boolean,false),
    events=coalesce(p_args->'events','[]'::jsonb)
   where p.room_id=r.id and p.member_id=p_member returning * into me;
  ok:=true;
  if r.kind='bingo' and (me.score->>'lines')::int>=3 and (me.score->>'completedAt')::int between 1 and me.tick then
   -- Keep the earliest verified tick even when responses arrive out of order.
   -- The first receipt gives the others time to submit without extending play.
   finish:=r.start_ms+50*(me.score->>'completedAt')::int;
   update baba_raid.contests x set end_ms=least(x.end_ms,finish),
    close_ms=least(x.close_ms,ts+12000) where x.id=r.id returning * into r;
  end if;
  if not exists(select 1 from baba_raid.contest_players p where p.room_id=r.id and p.tick=0 and not p.forfeited) then
   update baba_raid.contests x set close_ms=ts where x.id=r.id returning * into r;
  end if;
 end if;
 if ts>=r.close_ms and not r.paid then
  perform baba_raid.pay_contest(r.id);
  me.checkpoint:=null;me.kit:=null;
 end if;
 select jsonb_agg(jsonb_build_object('seat',p.seat,'name',p.nickname,'forfeit',p.forfeited)||case when ts>=r.close_ms then p.score else '{}'::jsonb end order by p.seat)
  into people from baba_raid.contest_players p where p.room_id=r.id and (r.start_ms is not null or p.seen_ms>=ts-30000);
 return jsonb_build_object('id',r.id,'now',ts,'start',r.start_ms,'end',r.end_ms,
  'mode',r.kind,'seed',r.seed,'kit',me.kit,'players',people,'seat',me.seat,'submitted',me.tick>0,'accepted',ok,'settleAt',r.close_ms,
  'state',case when r.start_ms is null then 'waiting' when ts>=r.close_ms then 'done' else 'playing' end);
end
$fn$;
revoke all on function public.baba_contest(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.baba_contest(text,text,uuid,jsonb) to service_role;

-- Private end listener. Nothing about catches, other members or standings
-- is sent over this channel. A reconnect gets the authoritative stop immediately.
create function public.baba_cup_finish_signal(p_member text,p_room uuid)
returns jsonb language sql stable security invoker set search_path='' as $finish$
 select jsonb_build_object('end',c.end_ms,'settleAt',c.close_ms,
   'now',floor(extract(epoch from statement_timestamp())*1000)::bigint,
   'ended',c.end_ms<c.start_ms+600000 or c.end_ms<=floor(extract(epoch from statement_timestamp())*1000)::bigint)
 from baba_raid.contests c join baba_raid.contest_players p on p.room_id=c.id
 where c.id=p_room and p.member_id=p_member and not p.forfeited
   and c.kind='bingo' and c.start_ms is not null;
$finish$;
revoke all on function public.baba_cup_finish_signal(text,uuid) from public,anon,authenticated;
grant execute on function public.baba_cup_finish_signal(text,uuid) to service_role;
