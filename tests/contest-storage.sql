-- Run in a transaction, always roll back. All IDs are fresh and none belong to real members.
begin;
set local role service_role;
do $test$
declare
 team text[]:=array[gen_random_uuid()::text,gen_random_uuid()::text,gen_random_uuid()::text,gen_random_uuid()::text];
 m text; i integer; rid uuid; data jsonb; item jsonb; ans jsonb; winner text;
 args jsonb:='{"name":"test","mode":"count","hero":"nami","revision":1,"kit":{"mode":"count"}}';
 original jsonb:='{"active":"nami","crew":{"nami":{"coins":100,"xp":10}},"xpCurveVersion":5}';
begin
 if exists(select 1 from baba_raid.contests where start_ms is null) then
  raise exception 'Only run the contest fixture with empty queues';
 end if;
 foreach m in array team loop
  insert into public.baba_rpg_profiles(member_id,revision,state) values(m,1,original);
 end loop;
 data:=public.baba_contest(team[1],'join',null,args);
 rid:=(data->>'id')::uuid;
 data:=public.baba_contest(team[1],'join',null,args);
 assert jsonb_array_length(data->'players')=1,'duplicate join';
 perform public.baba_contest(team[1],'leave',rid,'{}');
 assert (select used from public.baba_v335_quota(team[1],clock_timestamp()))=0,'queue costs a trip';
 for i in 1..4 loop
  data:=public.baba_contest(team[i],'join',null,args);
  assert jsonb_array_length(data->'players')=i,'waiting list';
  if i<4 then assert data->>'state'='waiting','early start';end if;
 end loop;
 rid:=(data->>'id')::uuid;
 assert data->>'state'='playing' and (data->>'end')::bigint-(data->>'start')::bigint=120000,'timer';
 assert public.baba_contest(gen_random_uuid()::text,'read',rid,'{}')->>'id' is null,'another member';
 foreach m in array team loop
  assert (select used from public.baba_v335_quota(m,clock_timestamp()))=1,'one ticket per player';
 end loop;
 update baba_raid.contests set start_ms=start_ms-10000 where id=rid;
 for i in 1..4 loop
  item:=jsonb_build_object('lines',0,'count',5-i,'coins',i*22,'marked','[]'::jsonb,'lastCatch',2);
  ans:=jsonb_build_object('from',0,'to',2,'played',true,'checkpoint','{"t":2}'::jsonb,'score',item,'events',jsonb_build_array(item));
  data:=public.baba_contest(team[i],'save',rid,ans);
  assert (data->>'accepted')::boolean,'valid checkpoint';
  data:=public.baba_contest(team[i],'save',rid,ans);
  assert not (data->>'accepted')::boolean,'duplicate receipt';
 end loop;
 update baba_raid.contests set close_ms=floor(extract(epoch from clock_timestamp())*1000)-1 where id=rid;
 data:=public.baba_contest(team[1],'read',rid,'{}');
 assert data->>'state'='done';
 perform baba_raid.pay_contest(rid);
 for i in 1..4 loop
  select state into item from public.baba_rpg_profiles where member_id=team[i];
  assert (item#>>'{crew,nami,xp}')::int=14-i,'XP';
  assert (item#>>'{crew,nami,coins}')::int=100+22*i,'shop value';
  assert (data->'players'->(i-1)->>'rank')::int=i,'rank';
 end loop;
 args:=args||'{"mode":"bingo","revision":2}'::jsonb;
 foreach m in array team loop data:=public.baba_contest(m,'join',null,args);end loop;
 rid:=(data->>'id')::uuid;
 update baba_raid.contests set start_ms=start_ms-11000 where id=rid;
 for i in 1..2 loop
  item:=jsonb_build_object('count',18,'lines',3,'coins',30,'completedAt',80-i,'lastCatch',80-i,'marked','[]'::jsonb);
  ans:=jsonb_build_object('from',0,'to',80-i,'played',true,'checkpoint',jsonb_build_object('t',80-i),
   'score',item,'events',jsonb_build_array('{"count":17,"lines":2,"coins":20,"lastCatch":45,"marked":[]}'::jsonb,item));
  data:=public.baba_contest(team[i],'save',rid,ans);
  assert (data->>'accepted')::boolean;
 end loop;
 update baba_raid.contests set close_ms=floor(extract(epoch from clock_timestamp())*1000)-1 where id=rid;
 data:=public.baba_contest(team[2],'read',rid,'{}');
 assert data#>>'{players,1,winner}'='true','first by simulation time';
 assert data#>>'{players,0,coins}'='20','late catch removed';
 assert data#>>'{players,3,xp}'='0','no reward for AFK';
 assert not has_function_privilege('anon','public.baba_contest(text,text,uuid,jsonb)','execute');
 assert not has_table_privilege('authenticated','baba_raid.contest_players','select');
end
$test$;
rollback;
