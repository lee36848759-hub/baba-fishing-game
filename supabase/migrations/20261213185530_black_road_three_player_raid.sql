-- Only the session-verified game function may enter or advance a room.
create schema baba_raid;
revoke all on schema baba_raid from public, anon, authenticated;
grant usage on schema baba_raid to service_role;
create table baba_raid.rooms (
 id uuid primary key default gen_random_uuid(),
 code text unique not null default upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
 locked boolean not null, touched timestamptz not null default now(),
 game jsonb not null, loot jsonb not null default '{}'
);
create table baba_raid.seats (
 member_id text primary key, room uuid not null references baba_raid.rooms on delete cascade
);
create index raid_room_seats on baba_raid.seats(room);
create table baba_raid.runs (
 member_id text not null, day date not null, room uuid not null, hero text not null,
 result text not null default 'fight', boss text not null, score int not null default 0,
 place int, coins int not null default 0, xp int not null default 0,
 prize jsonb not null default '[]', finished timestamptz, primary key(member_id,day)
);
create index raid_runs_room on baba_raid.runs(room);
create index raid_honors on baba_raid.runs(finished) where result='win';
create table baba_raid.invites (
 receiver text not null, room uuid not null references baba_raid.rooms on delete cascade,
 sent timestamptz not null default now(), primary key(receiver,room)
);
create index raid_invites_room on baba_raid.invites(room);
alter table baba_raid.rooms enable row level security;
alter table baba_raid.seats enable row level security;
alter table baba_raid.runs enable row level security;
alter table baba_raid.invites enable row level security;
revoke all on all tables in schema baba_raid from public,anon,authenticated;
grant select,insert,update,delete on all tables in schema baba_raid to service_role;

-- One tick is 250 ms. Only elapsed server time applies continuous input.
create function baba_raid.advance(g jsonb, upto bigint, seat int, mode text, hook boolean)
returns jsonb language plpgsql set search_path='' as $$
declare
 t bigint:=(g->>'t')::bigint; go bigint:=(g->>'go')::bigint; deadline bigint:=(g->>'end')::bigint;
 team jsonb:=g->'party'; p jsonb; i int; j int; hp int:=(g->>'hp')::int; cap int:=(g->>'max')::int;
 rush bigint:=(g->>'rush')::bigint; nx bigint:=(g->>'next')::bigint; target int:=(g->>'target')::int;
 stun bigint:=(g->>'stun')::bigint; k int:=(g->>'wave')::int; phase int; online boolean;
 act text; ten int; life int; dmg int; blocked int; down int; alive int;
 counter int; cycle int; hits int; assist int; stage int:=(g->>'stage')::int;
begin
 if g->>'phase'<>'fight' then return g; end if;
 if upto>=deadline and upto-t>32 then return g||jsonb_build_object('phase','loss','reason','time','t',deadline); end if;
 -- Stale input expires after two seconds, never fast-forward unattended damage.
 if upto-t>40 then t:=upto-40; end if;
 while t<least(upto,deadline) loop
  t:=t+1;
  if t<go then continue; end if;
  phase:=case when hp*10<=cap then 4 when hp*10<=4*cap then 3 when hp*10<=7*cap then 2 else 1 end;
  if t>=nx and t>=stun then
   k:=k+1;
   target:=case when phase=1 or phase=4 or (phase=3 and k%2=0) then -1 else (k-1)%3 end;
   rush:=t+case when phase=4 then 24 when phase=3 then 17 else 14 end;
   nx:=rush+case phase when 1 then 46 when 2 then 36 when 3 then 23 else 16 end;
   if target>=0 and (team->target->>'down')::int>0 then target:=-1; end if;
  end if;
  alive:=0; counter:=0;
  for i in 0..2 loop
   p:=team->i;
   if (p->>'down')::int=0 then
    alive:=alive+1;
   end if;
  end loop;
  if alive=0 then return g||jsonb_build_object('phase','loss','reason','lines','party',team,'t',t,'hp',hp); end if;
  for i in 0..2 loop
   p:=team->i; down:=(p->>'down')::int;
   online:=t-(p->>'seen')::bigint<=8;
   act:=case when online then p->>'act' else 'hold' end;
   life:=(p->>'hp')::int; ten:=(p->>'ten')::int; dmg:=0; blocked:=0; assist:=0;
   if down>0 then continue; end if;
   if t<rush and t>=stun and (target=-1 or target=i) then
    if act='drag' then
     ten:=ten-6; blocked:=3;
    else
     ten:=ten+case when act='reel' then 10 else 6 end;
     life:=life-2;
    end if;
   elsif act='reel' then
    dmg:=least(hp,(p->>'power')::int+case when t<stun then 2 else 0 end);
    if t>=stun then ten:=ten+2; end if;
    if ten>82 then life:=life-1; end if;

    if t<rush and target>=0 then counter:=counter+1; assist:=2; end if;
   else
    ten:=ten-case when act='drag' then 7 else 2 end;
    if online and t%3=0 then life:=least((p->>'vital')::int,life+1); end if;
   end if;
   if (ten>=100 or life<=0) and down=0 then down:=1; life:=0; alive:=alive-1; p:=p||jsonb_build_object('cause',case when ten>=100 then 'line' else 'hp' end,'act','hold','mark',-1); ten:=least(ten,100); end if;
   hp:=hp-dmg;
   p:=p||jsonb_build_object('ten',greatest(ten,0),'hp',life,'down',down,'damage',(p->>'damage')::int+dmg,
     'guard',(p->>'guard')::int+blocked,'help',(p->>'help')::int+assist,
     'score',(p->>'score')::int+dmg+blocked+assist);
   team:=jsonb_set(team,array[i::text],p);
  end loop;
  if alive=0 then return g||jsonb_build_object('phase','loss','reason','lines','party',team,'t',t,'hp',hp); end if;
  if counter=2 then rush:=greatest(t+1,rush-1); end if;
  exit when hp<=0;
 end loop;
 if seat>=0 and upto>=t then
  p:=team->seat;
  p:=p||jsonb_build_object('seen',upto,'act',case when (p->>'down')::int=0 and mode in ('reel','drag') then mode else 'hold' end);
  cycle:=(t-go)/60;
  if hook and t>=go and t<deadline and hp>0 and (p->>'down')::int=0 and (p->>'cycle')::int<cycle then
   hits:=case when (t-go)%60>=44 then 1 else 0 end;
   dmg:=least(hp,case when hits=1 then 92 else 29 end); hp:=hp-dmg;
   p:=p||jsonb_build_object('cycle',cycle,'mark',case when hits=1 then t else -1 end,
     'damage',(p->>'damage')::int+dmg,'score',(p->>'score')::int+dmg);
   team:=jsonb_set(team,array[seat::text],p);
   if hits=1 and hp>0 and (select min((v->>'mark')::bigint) from jsonb_array_elements(team) v)>=t-12 then
    dmg:=least(100,hp/3); hp:=hp-3*dmg;
    for j in 0..2 loop
     p:=team->j;
     team:=jsonb_set(team,array[j::text],p||jsonb_build_object('damage',(p->>'damage')::int+dmg,
        'score',(p->>'score')::int+dmg,'mark',-1));
    end loop;
    stun:=t+40; rush:=t; nx:=stun+16;
   end if;
  else team:=jsonb_set(team,array[seat::text],p);
  end if;
 end if;
 g:=g||jsonb_build_object('t',t,'party',team,'hp',hp,'rush',rush,'target',target,'next',nx,'stun',stun,'wave',k);
 if hp<=0 and stage=2 then return g||jsonb_build_object('phase','win'); end if;
 if t>=deadline then return g||jsonb_build_object('phase','loss','reason','time'); end if;
 if hp<=0 then
  for i in 0..2 loop
   p:=team->i;
   if (p->>'down')::int>0 then continue; end if;
   team:=jsonb_set(team,array[i::text],p||jsonb_build_object('hp',p->'vital','ten',15,'mark',-1,'cycle',-1,'act','hold'));
  end loop;
  return g||jsonb_build_object('stage',2,'hp',6400,'max',6400,'go',t+16,'next',t+52,
   'stun',0,'rush',0,'wave',0,'target',-1,'party',team);
 end if;
 return g;
end $$;
-- Called while holding the room row. A stage transition and its grants commit together.
create function baba_raid.pay(g jsonb, loot jsonb, rid uuid, stage_no int)
returns jsonb language plpgsql set search_path='' as $$
declare
 team jsonb:=g->'party'; p jsonb; who text; i int; ranking int; coin int; gain int;
 body jsonb; keypath text[]; stock text; h text; item text; items jsonb; full_prize jsonb;
begin
 for who in select v->>'m' from jsonb_array_elements(team) v order by 1 loop
  perform pg_advisory_xact_lock(hashtextextended(who,311));
 end loop;
 for i in 0..2 loop
  p:=team->i; who:=p->>'m'; h:=p->>'hero';
  select pos into ranking from
   (select v->>'m' as mid,row_number() over(order by (v->>'score')::int desc,(v->>'damage')::int desc,idx) as pos
    from jsonb_array_elements(team) with ordinality as x(v,idx)
    where (v->>'down')::int=0 and (v->>'score')::int>0) sorted where sorted.mid=who;
  coin:=0; gain:=0; items:='[]';
  if ranking is not null then
   if stage_no=2 then coin:=6000-ranking*1000; gain:=case ranking when 1 then 20 when 2 then 10 else 5 end; end if;
   items:=coalesce(loot->who->(stage_no-1),'[]'::jsonb);
  end if;
  select state into strict body from public.baba_rpg_profiles where member_id=who for update;
  stock:=body->>'active';
  if body#>array['crew',h] is null or body#>array['crew',stock] is null then raise exception 'RAID_PROFILE'; end if;
  if gain>0 then
   keypath:=array['crew',h,'xp'];
   body:=jsonb_set(body,keypath,to_jsonb(coalesce((body#>>keypath)::bigint,0)+gain));
   keypath:=array['crew',stock,'coins'];
   body:=jsonb_set(body,keypath,to_jsonb(coalesce((body#>>keypath)::bigint,0)+coin));
  end if;
  for item in select jsonb_array_elements_text(items) loop
   keypath:=array['crew',stock,'bag',item];
   body:=jsonb_set(body,keypath,to_jsonb(coalesce((body#>>keypath)::int,0)+1));
  end loop;
  if gain>0 or jsonb_array_length(items)>0 then
   update public.baba_rpg_profiles set state=body, revision=revision+1 where member_id=who;
  end if;
  full_prize:=coalesce(p->'items','[]'::jsonb)||items;
  p:=p||jsonb_build_object('items',full_prize,'coins',coin,'xp',gain);
  if stage_no=2 then p:=p||jsonb_build_object('rank',ranking); end if;
  team:=jsonb_set(team,array[i::text],p);
  update baba_raid.runs set score=(p->>'score')::int, prize=full_prize,coins=coin,xp=gain,
   place=case when stage_no=2 then ranking end,
   finished=case when stage_no=2 then clock_timestamp() end,
   result=case when stage_no=2 then case when gain>0 then 'win' else 'loss' end else 'fight' end
  where member_id=who and room=rid and result='fight';
  if not found then raise exception 'RAID_ALREADY_PAID'; end if;
 end loop;
 return jsonb_set(g,'{party}',team);
end $$;
revoke all on all functions in schema baba_raid from public,anon,authenticated;
grant execute on all functions in schema baba_raid to service_role;
create function public.baba_black_raid(m text, nick text, op text, args jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 at_time timestamptz:=clock_timestamp(); today date:=(at_time at time zone 'Asia/Seoul')::date;
 tick bigint:=floor(extract(epoch from at_time)*4);
 rid uuid; r baba_raid.rooms; g jsonb; team jsonb; p jsonb; me int; i int;
 other_id text; roll jsonb; packed jsonb:='{}'; listing jsonb; mine jsonb;
 rec record; entry jsonb; last_stage int;
begin
 if m is null or m='' then raise exception 'RAID_MEMBER'; end if;
 if op in ('create','join','leave','invite','ready','start') then
  perform pg_advisory_xact_lock(hashtextextended('baba.blackRoad.rooms',901));
 end if;
 select room into rid from baba_raid.seats where member_id=m;
 if op in ('join','create') then
  if rid is not null then return jsonb_build_object('error','이미 참여 중인 방이 있습니다.'); end if;
  if exists(select from baba_raid.runs where member_id=m and day=today) then return jsonb_build_object('error','오늘 레이드에 이미 출전했습니다.'); end if;
  if (args->'build'->>'lv')::int is null or (args->'build'->>'lv')::int<70 then return jsonb_build_object('error','Lv.70 이상 입장 가능합니다.'); end if;
  if op='create' then
   delete from baba_raid.rooms where touched<at_time-interval '1 day';
   insert into baba_raid.rooms(locked,game) values(coalesce((args->>'locked')::boolean,false),'{"phase":"wait","party":[]}') returning id into rid;
  else
   select x.id into rid from baba_raid.rooms x where x.game->>'phase'='wait'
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
   where x.touched>at_time-interval '45 seconds' and x.game->>'phase'='wait' and (not x.locked or iv.room is not null)
   order by (iv.room is not null) desc,x.touched desc limit 40) l;
  select coalesce(jsonb_agg(to_jsonb(z) order by z.day desc),'[]') into mine from
   (select day, case when result='fight' then 'loss' else result end result,hero,boss,place,score,coins,xp,prize
    from baba_raid.runs where member_id=m order by day desc limit 7) z;
  return jsonb_build_object('phase','lobby','rooms',listing,'history',mine,'used',
   exists(select from baba_raid.runs where member_id=m and day=today));
 end if;
 select * into r from baba_raid.rooms where id=rid for update;
 if not found then return jsonb_build_object('error','이 방은 종료됐습니다.'); end if;
 g:=r.game; team:=g->'party'; tick:=floor(extract(epoch from clock_timestamp())*4);
 if op not in ('join','create','poll') and (args->>'id') is distinct from rid::text then
  return jsonb_build_object('error','방 정보가 변경됐습니다.');
 end if;
 if g->>'phase'='wait' then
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
    if exists(select from baba_raid.runs where member_id=other_id and day=today) then
     return jsonb_build_object('error','오늘 레이드를 이미 진행한 회원이 있습니다.'); end if;
   end loop;
   tick:=floor(extract(epoch from clock_timestamp())*4);
   for i in 0..2 loop
    p:=team->i; other_id:=p->>'m'; entry:=args->'entries'->other_id;
    if entry ? 'upgraded' then
     update public.baba_rpg_profiles set state=entry->'upgraded',revision=revision+1 where member_id=other_id;
    end if;
    insert into baba_raid.runs(member_id,day,room,hero,boss) values(other_id,today,rid,p->>'hero',args->>'boss');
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
 select jsonb_agg(v-'m'-'rev' order by idx) into team from jsonb_array_elements(g->'party') with ordinality as x(v,idx);
 return g||jsonb_build_object('id',rid,'now',tick,'party',team,'me',me,'code',r.code,'locked',r.locked);
end $$;
revoke all on function public.baba_black_raid(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.baba_black_raid(text,text,text,jsonb) to service_role;
