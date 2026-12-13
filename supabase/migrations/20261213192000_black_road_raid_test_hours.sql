-- Preserve prior results as first attempts.
alter table baba_raid.runs add column attempt smallint not null default 1 check (attempt in (1,2));
alter table baba_raid.runs alter column attempt drop default,
 drop constraint runs_pkey, add primary key (member_id,day,attempt);
create unique index raid_one_seat_per_run on baba_raid.runs(member_id,room);

-- Test period. Either attempt can start at any time in [12:00,22:00) KST.
create function baba_raid.admission_open(instant timestamptz)
returns boolean language sql stable strict set search_path='' as $$
 select extract(hour from instant at time zone 'Asia/Seoul')::int between 12 and 21
$$;
revoke all on function baba_raid.admission_open(timestamptz) from public,anon,authenticated;
grant execute on function baba_raid.admission_open(timestamptz) to service_role;

create or replace function public.baba_black_raid(m text, nick text, op text, args jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 at_time timestamptz; today date; tick bigint; local_hour int;
 is_open boolean; used_count int;
 rid uuid; r baba_raid.rooms; g jsonb; team jsonb; p jsonb; me int; i int;
 other_id text; roll jsonb; packed jsonb:='{}'; listing jsonb; mine jsonb;
 rec record; entry jsonb; last_stage int;
begin
 if m is null or m='' then raise exception 'RAID_MEMBER'; end if;
 if op in ('create','join','leave','invite','ready','start') then
  perform pg_advisory_xact_lock(hashtextextended('baba.blackRoad.rooms',901));
 end if;
 -- Use server time after the lobby lock.
 at_time:=clock_timestamp();
 today:=(at_time at time zone 'Asia/Seoul')::date;
 local_hour:=extract(hour from at_time at time zone 'Asia/Seoul')::int;
 is_open:=baba_raid.admission_open(at_time);
 select room into rid from baba_raid.seats where member_id=m;
 if op in ('join','create') then
  if not is_open then return jsonb_build_object('error','레이드는 매일 낮 12시부터 밤 10시 전까지 입장할 수 있습니다.'); end if;
  if rid is not null then return jsonb_build_object('error','이미 참여 중인 방이 있습니다.'); end if;
  if (select count(*) from baba_raid.runs where member_id=m and day=today)>=2 then return jsonb_build_object('error','오늘 레이드 2회를 모두 사용했습니다.'); end if;
  if (args->'build'->>'lv')::int is null or (args->'build'->>'lv')::int<70 then return jsonb_build_object('error','Lv.70 이상 입장 가능합니다.'); end if;
  if op='create' then
   delete from baba_raid.rooms where touched<at_time-interval '1 day';
   insert into baba_raid.rooms(locked,game) values(coalesce((args->>'locked')::boolean,false),jsonb_build_object('phase','wait','party','[]'::jsonb,'day',today)) returning id into rid;
  else
   select x.id into rid from baba_raid.rooms x where x.game->>'phase'='wait' and is_open and x.game->>'day'=today::text
    and x.touched>at_time-interval '60 seconds'
    and (x.code=upper(args->>'code') or (x.id::text=args->>'id' and
     (not x.locked or exists(select from baba_raid.invites v where v.receiver=m and v.room=x.id and v.sent>at_time-interval '5 minutes'))));
   if rid is null then return jsonb_build_object('error','방 번호가 다르거나 모집이 끝났습니다.'); end if;
  end if;
 end if;
 if rid is null then
  if op<>'poll' then return jsonb_build_object('error','모집 화면에서 다시 참여해 주세요.'); end if;
  select coalesce(jsonb_agg(v order by invited desc,touched desc),'[]') into listing from (
   select x.touched,iv.room is not null as invited,
    jsonb_build_object('id',x.id,'name',x.game#>>'{party,0,n}','size',jsonb_array_length(x.game->'party'),
    'invited',iv.room is not null,'locked',x.locked) as v
   from baba_raid.rooms x left join baba_raid.invites iv on iv.receiver=m and iv.room=x.id and iv.sent>at_time-interval '5 minutes'
   where x.touched>at_time-interval '45 seconds' and x.game->>'phase'='wait' and is_open and x.game->>'day'=today::text and (not x.locked or iv.room is not null)
   order by (iv.room is not null) desc,x.touched desc limit 40) l;
  select coalesce(jsonb_agg(to_jsonb(z) order by z.day desc,z.attempt desc),'[]') into mine from
   (select day,attempt, case when result='fight' then 'loss' else result end result,hero,boss,place,score,coins,xp,prize
    from baba_raid.runs where member_id=m order by day desc,attempt desc limit 14) z;
  select count(*) into used_count from baba_raid.runs where member_id=m and day=today;
  return jsonb_build_object('phase','lobby','rooms',listing,'history',mine,
   'admissionOpen',is_open,'hour',local_hour,'leftToday',2-used_count,
   'used',not is_open or used_count>=2);
 end if;
 select * into r from baba_raid.rooms where id=rid for update;
 if not found then return jsonb_build_object('error','이 방은 종료됐습니다.'); end if;
 g:=r.game; team:=g->'party'; tick:=floor(extract(epoch from clock_timestamp())*4);
 if op not in ('join','create','poll') and (args->>'id') is distinct from rid::text then
  return jsonb_build_object('error','방 정보가 변경됐습니다.');
 end if;
 if g->>'phase'='wait' then
  -- A fight started before 22:00 keeps its full timer. Only waiting rooms expire.
  if not is_open or g->>'day' is distinct from today::text or not baba_raid.admission_open(clock_timestamp()) then
   delete from baba_raid.rooms where id=rid;
   return jsonb_build_object('phase','left');
  end if;
  -- Evict absent members, transferring leadership to the next seat.
  delete from baba_raid.seats s where s.room=rid and s.member_id in
   (select v->>'m' from jsonb_array_elements(team) v where (v->>'seen')::bigint<tick-180);
  select coalesce(jsonb_agg(v order by idx),'[]') into team from jsonb_array_elements(team) with ordinality as x(v,idx)
    where (v->>'seen')::bigint>=tick-180;
  if op in ('join','create') then
   if jsonb_array_length(team)>=3 then return jsonb_build_object('error','이미 세 명이 모였습니다.'); end if;
   insert into baba_raid.seats values(m,rid);
   team:=team||jsonb_build_array(args->'build'||jsonb_build_object('m',m,'n',nick,'ready',false,'seen',tick));
  end if;
  select idx-1 into me from jsonb_array_elements(team) with ordinality as x(v,idx) where v->>'m'=m;
  if me is null or op='leave' then
   if me is not null then team:=team-me; delete from baba_raid.seats where member_id=m and room=rid; end if;
   if jsonb_array_length(team)=0 then delete from baba_raid.rooms where id=rid;
   else update baba_raid.rooms set game=jsonb_set(g,'{party}',team) where id=rid; end if;
   return jsonb_build_object('phase','left');
  end if;
  p:=team->me||jsonb_build_object('seen',tick);
  if op='ready' then
   if (args->>'ready')::boolean then
    if coalesce((args->'build'->>'lv')::int,0)<70 then return jsonb_build_object('error','레벨을 확인해 주세요.'); end if;
    p:=p||(args->'build');
   end if;
   p:=p||jsonb_build_object('ready',(args->>'ready')::boolean);
  end if;
  team:=jsonb_set(team,array[me::text],p); g:=jsonb_set(g,'{party}',team);
  if op='invite' then
   select member_id into other_id from public.baba_rpg_member_names where nickname=args->>'name' and member_id<>m limit 1;
   if other_id is null then return jsonb_build_object('error','회원이 없습니다.'); end if;
   insert into baba_raid.invites(receiver,room) values(other_id,rid) on conflict(receiver,room) do update set sent=now();
  end if;
  if op in ('prepare','start') then
   if me<>0 or jsonb_array_length(team)<>3 or exists(select from jsonb_array_elements(team) v
     where not (v->>'ready')::boolean or (v->>'seen')::bigint<tick-48) then
    return jsonb_build_object('error','접속 중인 세 명 모두 준비를 눌러야 합니다.'); end if;
   if op='prepare' then return jsonb_build_object('members',(select jsonb_agg(v->>'m') from jsonb_array_elements(team) v)); end if;
   for other_id in select v->>'m' from jsonb_array_elements(team) v order by 1 loop
    perform pg_advisory_xact_lock(hashtextextended(other_id,311));
   end loop;
   for i in 0..2 loop
    p:=team->i; other_id:=p->>'m'; entry:=args->'entries'->other_id;
    select state,revision into rec from public.baba_rpg_profiles where member_id=other_id for update;
    if not found or entry is null or rec.revision is distinct from (entry->>'rev')::bigint
      or rec.revision is distinct from (p->>'rev')::bigint or rec.state->>'active' is distinct from p->>'hero'
      or coalesce((p->>'lv')::int,0)<70 then
     return jsonb_build_object('error','캐릭터나 장비가 바뀌었습니다. 준비를 취소하고 다시 눌러 주세요.'); end if;
    select count(*) into used_count from baba_raid.runs where member_id=other_id and day=today;
    if used_count>=2 then
     return jsonb_build_object('error','오늘 레이드 2회를 모두 사용한 회원이 있습니다.'); end if;
    team:=jsonb_set(team,array[i::text,'attempt'],to_jsonb(used_count+1));
   end loop;
   -- Check the cutoff again after acquiring all profile locks.
   at_time:=clock_timestamp();
   if not baba_raid.admission_open(at_time) or (at_time at time zone 'Asia/Seoul')::date<>today then
    return jsonb_build_object('error','오늘 레이드 입장이 마감되었습니다.');
   end if;
   tick:=floor(extract(epoch from at_time)*4);
   for i in 0..2 loop
    p:=team->i; other_id:=p->>'m'; entry:=args->'entries'->other_id;
    if entry ? 'upgraded' then
     update public.baba_rpg_profiles set state=entry->'upgraded',revision=revision+1 where member_id=other_id;
    end if;
    insert into baba_raid.runs(member_id,day,attempt,room,hero,boss)
     values(other_id,today,(p->>'attempt')::int,rid,p->>'hero',args->>'boss');
    packed:=jsonb_set(packed,array[other_id],entry->'loot');
    team:=jsonb_set(team,array[i::text],p||jsonb_build_object('act','hold','hp',p->'vital','ten',18,'guard',0,
      'damage',0,'help',0,'score',0,'down',0,'mark',-1,'cycle',-1,'items','[]'::jsonb));
   end loop;
   g:=jsonb_build_object('party',team,'t',tick,'go',tick+16,'end',tick+1216,'phase','fight','stage',1,
    'fish',args->>'fish','boss',args->>'boss','hp',1900,'max',1900,'next',tick+56,'wave',0,'target',-1,'rush',0,'stun',0);
   update baba_raid.rooms set loot=packed where id=rid;
  end if;
 else
  select idx-1 into me from jsonb_array_elements(team) with ordinality as x(v,idx) where v->>'m'=m;
  if me is null then return jsonb_build_object('error','방에 참여한 회원이 아닙니다.'); end if;
  if g->>'phase'='fight' then
   last_stage:=(g->>'stage')::int;
   g:=baba_raid.advance(g,tick,me,args->>'act',coalesce((args->>'hook')::boolean,false));
   if last_stage=1 and (g->>'stage')='2' then g:=baba_raid.pay(g,r.loot,rid,1); end if;
   if g->>'phase'='win' then g:=baba_raid.pay(g,r.loot,rid,2); end if;
   if g->>'phase'='loss' then
    update baba_raid.runs a set result='loss',finished=now(),score=(v->>'score')::int
     from jsonb_array_elements(g->'party') v where a.member_id=v->>'m' and a.room=rid and a.result='fight';
   end if;
  end if;
  if op='leave' and g->>'phase' in ('win','loss') then
   delete from baba_raid.seats where member_id=m and room=rid;
   update baba_raid.rooms set game=g,touched=now() where id=rid;
   return jsonb_build_object('phase','left');
  end if;
 end if;
 update baba_raid.rooms set game=g,touched=now() where id=rid;
 select jsonb_agg(v-'m'-'rev'-'attempt' order by idx) into team from jsonb_array_elements(g->'party') with ordinality as x(v,idx);
 return g||jsonb_build_object('id',rid,'now',tick,'party',team,'me',me,'code',r.code,'locked',r.locked);
end $$;
revoke all on function public.baba_black_raid(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.baba_black_raid(text,text,text,jsonb) to service_role;
