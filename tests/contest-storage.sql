-- Run in a transaction, always roll back. All IDs are fresh and none belong to real members.
begin;
set local role service_role;
do $test$
declare
 team text[]:=array[gen_random_uuid()::text,gen_random_uuid()::text,gen_random_uuid()::text,gen_random_uuid()::text];
 m text; i integer; rid uuid; data jsonb; item jsonb; ans jsonb; winner text;
 args jsonb:='{"name":"test","batch":1,"mode":"count","hero":"nami","revision":1,"kit":{"mode":"count"}}';
 original jsonb:='{"active":"nami","crew":{"nami":{"coins":100,"xp":10}},"xpCurveVersion":5}';
begin
 foreach m in array team loop
  insert into public.baba_rpg_profiles(member_id,revision,state) values(m,1,original);
 end loop;
 data:=public.baba_contest(team[1],'join',null,args);
 assert data->>'error'='CONTEST_UPDATE_REQUIRED','old client cannot auto-match';
 data:=public.baba_contest(team[1],'create',null,args||'{"title":"빈 방"}');
 rid:=(data->>'id')::uuid;
 assert data->>'state'='waiting' and data->>'locked'='false','open room';
 assert public.baba_contest(team[1],'create',null,args||'{"title":"두 번째 방"}')->>'error'='CONTEST_ALREADY_JOINED','double room';
 perform public.baba_contest(team[1],'leave',rid,'{}');
 assert not exists(select 1 from baba_raid.contests where id=rid),'empty room closed';
 assert (select used from public.baba_v335_quota(team[1],clock_timestamp()))=0,'queue costs a trip';
 data:=public.baba_contest(team[1],'create',null,args||'{"title":"돔 낚시"}');
 rid:=(data->>'id')::uuid;
 for i in 2..4 loop
  data:=public.baba_contest(team[i],'join',rid,args);
  assert jsonb_array_length(data->'players')=i,'waiting list';
  assert data->>'state'='waiting','fourth player must not auto-start';
 end loop;
 assert public.baba_contest(team[4],'start',rid,'{}')->>'error'='CONTEST_HOST','host only';
 foreach m in array team loop
  assert (select used from public.baba_v335_quota(m,clock_timestamp()))=0,'unstarted room charged';
 end loop;
 data:=public.baba_contest(team[1],'start',rid,'{}');
 assert data->>'start'=public.baba_contest(team[1],'start',rid,'{}')->>'start','duplicate start';
 assert public.baba_contest(team[4],'leave',rid,'{"waiting":true}')->>'state'='playing','start/leave race';
 assert data->>'state'='playing' and (data->>'end')::bigint-(data->>'start')::bigint=120000,'timer';
 assert public.baba_contest(gen_random_uuid()::text,'read',rid,'{}')->>'id' is null,'another member';
 foreach m in array team loop
  assert (select used from public.baba_v335_quota(m,clock_timestamp()))=1,'one ticket per player';
 end loop;
 assert public.baba_cup_finish_signal(team[1],rid) is null,'count has no push listener';
 update baba_raid.contests set start_ms=start_ms-127000,end_ms=end_ms-127000 where id=rid;
 for i in 1..4 loop
  item:=jsonb_build_object('lines',0,'count',5-i,'coins',i*22,'marked','[]'::jsonb,'lastCatch',2);
  ans:=jsonb_build_object('to',2400,'played',true,'score',item,'events',jsonb_build_array(item));
  data:=public.baba_contest(team[i],'submit',rid,ans);
  assert (data->>'accepted')::boolean,'valid final replay';
  data:=public.baba_contest(team[i],'submit',rid,ans);
  assert not (data->>'accepted')::boolean,'duplicate receipt';
  if i<4 then assert data#>>'{players,0,count}' is null,'no live scores'; end if;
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
 data:=public.baba_contest(team[1],'create',null,args||'{"title":"빙고 방"}');
 rid:=(data->>'id')::uuid;
 for i in 2..4 loop perform public.baba_contest(team[i],'join',rid,args);end loop;
 data:=public.baba_contest(team[1],'start',rid,'{}');
 assert data->>'state'='playing' and (data->>'end')::bigint-(data->>'start')::bigint=600000,'bingo timer';
 update baba_raid.contests set start_ms=start_ms-11000 where id=rid;
 assert not (public.baba_cup_finish_signal(team[1],rid)->>'ended')::boolean,'no early stop';
 assert public.baba_cup_finish_signal(gen_random_uuid()::text,rid) is null,'no spectator';
 data:=public.baba_contest(team[1],'submit',rid,'{"to":5,"played":true,"score":{"count":1,"lines":0}}');
 assert not (data->>'accepted')::boolean,'no intermediate save';
 for i in 1..2 loop
  item:=jsonb_build_object('count',18,'lines',3,'coins',30,'completedAt',80-i,'lastCatch',80-i,'marked','[]'::jsonb);
  ans:=jsonb_build_object('to',80-i,'played',true,
   'score',item,'events',jsonb_build_array('{"count":17,"lines":2,"coins":20,"lastCatch":45,"marked":[]}'::jsonb,item));
  data:=public.baba_contest(team[i],'submit',rid,ans);
  assert (data->>'accepted')::boolean;
  assert (public.baba_cup_finish_signal(team[3],rid)->>'ended')::boolean,'push after verified bingo';
  assert (data->>'end')::bigint-(data->>'start')::bigint=50*(80-i),'server cut at earliest finish';
 end loop;
 update baba_raid.contests set close_ms=floor(extract(epoch from clock_timestamp())*1000)-1 where id=rid;
 data:=public.baba_contest(team[2],'read',rid,'{}');
 assert data#>>'{players,1,winner}'='true','first by simulation time';
 assert data#>>'{players,0,coins}'='20','late catch removed';
 assert data#>>'{players,3,xp}'='0','no reward for AFK';
 assert public.baba_cup_rankings(team[1])#>>'{bingo,mine,ticks}' is null,'late win not ranked';
 assert public.baba_cup_rankings(team[2])#>>'{bingo,mine,ticks}'='78','bingo time saved';
 assert public.baba_cup_rankings(team[1])#>>'{count,mine,count}'='4','timed best saved';
 assert not has_function_privilege('anon','public.baba_cup_finish_signal(text,uuid)','execute');
 assert not has_function_privilege('anon','public.baba_contest(text,text,uuid,jsonb)','execute');
 assert not has_table_privilege('authenticated','baba_raid.contest_players','select');
end
$test$;
rollback;
