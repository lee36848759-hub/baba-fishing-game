-- Only the verified competition worker can enter a room or see its waiting chat.
-- Matches already playing retain the same replay, cutoff and payout protocol.
set local lock_timeout='4s';
select pg_advisory_xact_lock(740073201);
alter table baba_raid.contests
 add column room_title text not null default '바바컵' check(char_length(room_title) between 1 and 24),
 add column host_seat smallint not null default 0 check(host_seat between 0 and 3),
 add column lock_hash text,
 add column lobby_messages jsonb not null default '[]';
alter table baba_raid.contest_players
 add column joined_ms bigint not null default 0,
 add column last_chat_ms bigint not null default 0;

create table baba_raid.cup_join_limits (
 room_id uuid not null references baba_raid.contests(id) on delete cascade,
 member_id text not null,
 since_ms bigint not null,
 failures integer not null,
 primary key(room_id,member_id)
);
alter table baba_raid.cup_join_limits enable row level security;
revoke all on baba_raid.cup_join_limits from public,anon,authenticated;
grant select,insert,update,delete on baba_raid.cup_join_limits to service_role;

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
 pass text;
 title text;
 body text;
 msg_id bigint;
 messages jsonb;
 admission boolean:=p_op in ('create','join');
begin
 if p_member is null or p_member='' or p_op is null or p_op not in
    ('create','join','resume','start','chat','read','submit','leave') then
  raise exception 'invalid contest operation';
 end if;
 if admission then
  -- Two simultaneous requests from the same member cannot acquire different seats.
  perform pg_advisory_xact_lock(hashtextextended(p_member,740073201));
  -- Serialize against a simultaneous heartbeat on a seat just reaching expiry.
  -- Lock both rooms in UUID order before deciding whether the old seat is free.
  perform 1 from baba_raid.contests c where c.id=p_room or
   (c.start_ms is null and exists(select 1 from baba_raid.contest_players p
     where p.room_id=c.id and p.member_id=p_member))
   order by c.id for update;
 end if;
 ts:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 if admission and (p_args->>'batch' is distinct from '1' or (p_op='join' and p_room is null)) then
  return jsonb_build_object('now',ts,'error','CONTEST_UPDATE_REQUIRED');
 end if;
 if admission or p_op='resume' then
  select x.* into r from baba_raid.contests x join baba_raid.contest_players p on p.room_id=x.id
   where p.member_id=p_member and not p.forfeited and
    (x.close_ms>ts or (x.start_ms is null and p.seen_ms>=ts-60000))
   order by x.created_ms desc limit 1 for update of x;
  if admission and r.id is not null then
   return jsonb_build_object('now',ts,'error','CONTEST_ALREADY_JOINED');
  end if;
 else
  select x.* into r from baba_raid.contests x where x.id=p_room and exists
   (select 1 from baba_raid.contest_players p where p.room_id=x.id and p.member_id=p_member) for update;
 end if;
 if admission then
  title:=btrim(coalesce(p_args->>'title',''));
  pass:=btrim(coalesce(p_args->>'password',''));
  if coalesce(p_args->>'mode','') not in ('count','bingo') or
     (p_op='create' and (char_length(title) not between 1 and 24 or title~'[[:cntrl:]]')) or
     char_length(pass)>16 or pass~'[[:cntrl:]]' then
   return jsonb_build_object('now',ts,'error','CONTEST_INVALID');
  end if;
  if not exists(select 1 from public.baba_rpg_profiles b where b.member_id=p_member
     and b.revision=(p_args->>'revision')::bigint and b.state->>'active'=p_args->>'hero') then
   return jsonb_build_object('now',ts,'error','CONTEST_PROFILE_CHANGED');
  end if;
  if (select used from public.baba_v335_quota(p_member,statement_timestamp()))>=public.baba_rpg_daily_limit(p_member,statement_timestamp()) then
   return jsonb_build_object('now',ts,'error','CONTEST_TICKETS');
  end if;
  if p_op='create' then
   insert into baba_raid.contests(kind,created_ms,room_title,lock_hash)
    values(p_args->>'mode',ts,title,case when pass<>'' then extensions.crypt(pass,extensions.gen_salt('bf',9)) end)
    returning * into r;
  else
   select x.* into r from baba_raid.contests x where x.id=p_room for update;
   if r.id is null or r.kind<>p_args->>'mode' or r.start_ms is not null then
    return jsonb_build_object('now',ts,'error','CONTEST_CLOSED');
   end if;
  end if;
 end if;
 ts:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 if r.id is null then return jsonb_build_object('now',ts);end if;
 if r.start_ms is null then
  -- The room row serializes departures, stale-seat reuse, host succession and start.
  delete from baba_raid.contest_players p where p.room_id=r.id and (p.seen_ms<ts-60000 or p.forfeited);
  if p_op='leave' then
   delete from baba_raid.contest_players p where p.room_id=r.id and p.member_id=p_member;
  end if;
  if p_op<>'create' and not exists(select 1 from baba_raid.contest_players p where p.room_id=r.id and p.seat=r.host_seat) then
   select p.seat into pos from baba_raid.contest_players p where p.room_id=r.id order by p.joined_ms,p.seat limit 1;
   if pos is null then
    delete from baba_raid.contests x where x.id=r.id;
    if p_op='join' then return jsonb_build_object('now',ts,'error','CONTEST_CLOSED');end if;
    return jsonb_build_object('now',ts);
   end if;
   update baba_raid.contests x set host_seat=pos where x.id=r.id returning * into r;
  end if;
  if p_op='leave' then return jsonb_build_object('now',ts);end if;
  if admission then
   select n into pos from generate_series(0,3) n where not exists
    (select 1 from baba_raid.contest_players p where p.room_id=r.id and p.seat=n) order by n limit 1;
   if pos is null then return jsonb_build_object('now',ts,'error','CONTEST_FULL');end if;
   if p_op='join' and r.lock_hash is not null then
    if exists(select 1 from baba_raid.cup_join_limits l where l.room_id=r.id and l.member_id=p_member
       and l.since_ms>ts-60000 and l.failures>=5) then
     return jsonb_build_object('now',ts,'error','CONTEST_RATE');
    end if;
    if pass='' or extensions.crypt(pass,r.lock_hash) is distinct from r.lock_hash then
     insert into baba_raid.cup_join_limits as l(room_id,member_id,since_ms,failures)
      values(r.id,p_member,ts,1) on conflict(room_id,member_id) do update set
       failures=case when l.since_ms<=ts-60000 then 1 else l.failures+1 end,
       since_ms=case when l.since_ms<=ts-60000 then ts else l.since_ms end;
     return jsonb_build_object('now',ts,'error','CONTEST_PASSWORD');
    end if;
    delete from baba_raid.cup_join_limits l where l.room_id=r.id and l.member_id=p_member;
   end if;
   insert into baba_raid.contest_players(room_id,member_id,seat,nickname,seen_ms,joined_ms,profile_rev,hero,kit,upgrade_xp)
    values(r.id,p_member,pos,left(p_args->>'name',50),ts,ts,(p_args->>'revision')::bigint,p_args->>'hero',p_args->'kit',p_args->'xp');
  end if;
 end if;
 select * into me from baba_raid.contest_players p where p.room_id=r.id and p.member_id=p_member;
 if me.member_id is null or me.forfeited then return jsonb_build_object('now',ts);end if;
 if r.start_ms is null then
  update baba_raid.contest_players p set seen_ms=ts where p.room_id=r.id and p.member_id=p_member;
  if p_op='chat' then
   body:=btrim(coalesce(p_args->>'text',''));
   if char_length(body) not between 1 and 120 or body~'[[:cntrl:]]' then
    return jsonb_build_object('now',ts,'error','CONTEST_INVALID');
   end if;
   if ts-me.last_chat_ms<700 then return jsonb_build_object('now',ts,'error','CONTEST_CHAT_RATE');end if;
   update baba_raid.contest_players p set last_chat_ms=ts where p.room_id=r.id and p.member_id=p_member;
   msg_id:=coalesce((r.lobby_messages#>>'{-1,id}')::bigint,0)+1;
   if jsonb_array_length(r.lobby_messages)>=30 then r.lobby_messages:=r.lobby_messages-0;end if;
   update baba_raid.contests x set lobby_messages=r.lobby_messages||jsonb_build_array(jsonb_build_object(
    'id',msg_id,'sender',p_member,'seat',me.seat,'name',me.nickname,'text',body))
    where x.id=r.id returning * into r;
  elsif p_op='start' then
   if r.host_seat<>me.seat then return jsonb_build_object('now',ts,'error','CONTEST_HOST');end if;
   if (select count(*) from baba_raid.contest_players p where p.room_id=r.id)<>4 then
    return jsonb_build_object('now',ts,'error','CONTEST_NEED_FOUR');
   end if;
   -- Match the lock order of ordinary casts. Spend no tickets until every seat passes.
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
    if profile.revision is distinct from participant.profile_rev or (profile.state->>'active') is distinct from participant.hero
      or participant.seen_ms<ts-60000 or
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
    delete from baba_raid.cup_join_limits l where l.room_id=r.id;
    finish:=ts+6000+case when r.kind='bingo' then 600000 else 120000 end;
    update baba_raid.contests x set start_ms=ts+6000,end_ms=finish,close_ms=finish+9000,
     lobby_messages='[]',lock_hash=null where x.id=r.id returning * into r;
   elsif not exists(select 1 from baba_raid.contest_players p where p.room_id=r.id and p.member_id=p_member) then
    select p.seat into pos from baba_raid.contest_players p where p.room_id=r.id order by p.joined_ms,p.seat limit 1;
    if pos is null then delete from baba_raid.contests x where x.id=r.id;
    else update baba_raid.contests x set host_seat=pos where x.id=r.id;end if;
    return jsonb_build_object('now',ts,'error','CONTEST_PROFILE_CHANGED');
   end if;
  end if;
 elsif p_op='leave' and not coalesce((p_args->>'waiting')::boolean,false) then
  if ts<r.end_ms then
   update baba_raid.contest_players p set forfeited=true,checkpoint=null where p.room_id=r.id and p.member_id=p_member;
  end if;
  return jsonb_build_object('now',ts);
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
  into people from baba_raid.contest_players p where p.room_id=r.id and (r.start_ms is not null or p.seen_ms>=ts-60000);
 if r.start_ms is null then
  select coalesce(jsonb_agg((v-'sender')||jsonb_build_object('mine',v->>'sender'=p_member) order by n),'[]'::jsonb)
   into messages from jsonb_array_elements(r.lobby_messages) with ordinality as msgs(v,n);
 end if;
 return jsonb_build_object('id',r.id,'now',ts,'title',r.room_title,'hostSeat',r.host_seat,
  'locked',r.lock_hash is not null,'messages',messages,'start',r.start_ms,'end',r.end_ms,
  'mode',r.kind,'seed',case when r.start_ms is not null then r.seed end,
  'kit',case when r.start_ms is not null then me.kit end,'players',people,'seat',me.seat,'submitted',me.tick>0,'accepted',ok,'settleAt',r.close_ms,
  'state',case when r.start_ms is null then 'waiting' when ts>=r.close_ms then 'done' else 'playing' end);
end
$fn$;
revoke all on function public.baba_contest(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.baba_contest(text,text,uuid,jsonb) to service_role;

-- Read-only directory for the Cup. The room identifier selects a destination,
-- never authorizes entry. Predict the same successor as the locked room operation.
create or replace function public.baba_cup_matches(p_member text)
returns jsonb language sql stable security invoker set search_path='' as $matches$
 with clock as (
  select floor(extract(epoch from statement_timestamp())*1000)::bigint as ms
 ), live as (
  select c.id,c.kind,c.created_ms,c.start_ms,c.end_ms,c.room_title,c.host_seat,c.lock_hash is not null as locked,clock.ms,
   case when c.start_ms is null then 'waiting'
        when clock.ms<c.start_ms then 'starting'
        when clock.ms<c.end_ms then 'playing' else 'settling' end as phase
  from baba_raid.contests c cross join clock
  where not c.paid and (c.start_ms is null or c.close_ms>clock.ms)
 ), lineups as (
  select l.id,l.kind,l.created_ms,l.start_ms,l.end_ms,l.phase,l.room_title,l.locked,
   (array_agg(p.seat order by (p.seat=l.host_seat) desc,p.joined_ms,p.seat))[1] as host_seat,
   bool_or(p.member_id=p_member and not p.forfeited) as own_match,
   jsonb_agg(jsonb_build_object('seat',p.seat,'name',p.nickname,'mine',p.member_id=p_member,
    'state',case when p.forfeited then 'forfeit' when p.tick>0 then 'submitted' else l.phase end)
    order by p.seat) as players
  from live l join baba_raid.contest_players p on p.room_id=l.id
  where l.start_ms is not null or (not p.forfeited and p.seen_ms>=l.ms-60000)
  group by l.id,l.kind,l.created_ms,l.start_ms,l.end_ms,l.phase,l.room_title,l.locked
 )
 select jsonb_build_object('now',(select ms from clock),'rooms',
  coalesce(jsonb_agg(jsonb_build_object('id',id,'title',room_title,'hostSeat',host_seat,'locked',locked,
    'mode',kind,'state',phase,'start',start_ms,'end',end_ms,'players',players)
   order by own_match desc,(phase='waiting') desc,created_ms desc,id),'[]'::jsonb))
 from lineups;
$matches$;
revoke all on function public.baba_cup_matches(text) from public,anon,authenticated;
grant execute on function public.baba_cup_matches(text) to service_role;
