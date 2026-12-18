-- All players and rooms here are transient fixtures. Do not commit.
begin;
set local role service_role;
do $test$
declare
 team text[]:=array(select gen_random_uuid()::text from generate_series(1,6));
 m text; i integer; rid uuid; second_id uuid; data jsonb; listed jsonb;
 args jsonb:='{"name":"방장","batch":1,"mode":"bingo","hero":"nami","revision":1,"kit":{"mode":"bingo"}}';
 original jsonb:='{"active":"nami","crew":{"nami":{"coins":100,"xp":10}},"xpCurveVersion":5}';
 password jsonb:='{"password":"비밀24"}';
begin
 assert not has_table_privilege('authenticated','baba_raid.cup_join_limits','select');
 assert not has_table_privilege('anon','baba_raid.contests','select');
 assert not has_function_privilege('authenticated','public.baba_contest(text,text,uuid,jsonb)','execute');
 foreach m in array team loop
  insert into public.baba_rpg_profiles(member_id,revision,state) values(m,1,original);
 end loop;
 assert public.baba_contest(team[1],'create',null,args||'{"title":"  "}')->>'error'='CONTEST_INVALID';
 data:=public.baba_contest(team[1],'create',null,args||password||'{"title":"남해 빙고"}');
 rid:=(data->>'id')::uuid;
 assert data->>'locked'='true' and data->>'hostSeat'='0' and data->>'title'='남해 빙고';
 assert position('비밀24' in data::text)=0 and not (data?'lock_hash');
 assert (select lock_hash is not null and lock_hash<>'비밀24' from baba_raid.contests where id=rid);
 assert public.baba_contest(team[1],'start',rid,'{}')->>'error'='CONTEST_NEED_FOUR';
 data:=public.baba_contest(team[6],'create',null,args||'{"title":"다른 방"}');
 second_id:=(data->>'id')::uuid;
 assert rid<>second_id;
 assert public.baba_contest(team[1],'join',second_id,args)->>'error'='CONTEST_ALREADY_JOINED';
 assert public.baba_contest(team[2],'join',rid,args)->>'error'='CONTEST_PASSWORD';
 assert public.baba_contest(team[2],'join',rid,args||'{"password":"다름"}')->>'error'='CONTEST_PASSWORD';
 for i in 1..5 loop
  assert public.baba_contest(team[5],'join',rid,args)->>'error'='CONTEST_PASSWORD';
 end loop;
 assert public.baba_contest(team[5],'join',rid,args||password)->>'error'='CONTEST_RATE';
 assert public.baba_contest(team[2],'join',rid,args||password||'{"mode":"count"}')->>'error'='CONTEST_CLOSED';
 data:=public.baba_contest(team[2],'join',rid,args||password||'{"name":"친구"}');
 assert data->>'seat'='1' and data->>'title'='남해 빙고';
 assert public.baba_contest(team[3],'chat',rid,'{"text":"외부"}')->>'id' is null;
 assert public.baba_contest(team[2],'chat',rid,'{"text":"  "}')->>'error'='CONTEST_INVALID';
 data:=public.baba_contest(team[2],'chat',rid,'{"text":"같이 출발!"}');
 assert data#>>'{messages,0,name}'='친구' and data#>>'{messages,0,mine}'='true';
 assert data#>>'{messages,0,text}'='같이 출발!' and position(team[2] in data::text)=0;
 assert public.baba_contest(team[2],'chat',rid,'{"text":"중복"}')->>'error'='CONTEST_CHAT_RATE';
 data:=public.baba_contest(team[1],'resume',null,'{}');
 assert data#>>'{messages,0,mine}'='false' and data#>>'{messages,0,text}'='같이 출발!';
 select v into listed from jsonb_array_elements(public.baba_cup_matches(team[6])->'rooms') v where v->>'id'=rid::text;
 assert listed->>'locked'='true' and listed->>'title'='남해 빙고' and listed->>'hostSeat'='0';
 assert not listed?|array['messages','password','lock_hash','kit','seed'] and position('같이 출발!' in listed::text)=0;
 assert public.baba_contest(team[6],'read',rid,'{}')->>'messages' is null;
 perform public.baba_contest(team[1],'leave',rid,'{"waiting":true}');
 data:=public.baba_contest(team[2],'read',rid,'{}');
 assert data->>'hostSeat'='1','host succession';
 for i in 1..31 loop
  update baba_raid.contest_players set last_chat_ms=0 where room_id=rid and seat=1;
  data:=public.baba_contest(team[2],'chat',rid,jsonb_build_object('text','인사'||i));
 end loop;
 assert jsonb_array_length(data->'messages')=30 and data#>>'{messages,0,id}'='3','bounded history';
 for i in 3..5 loop
  if i=5 then update baba_raid.cup_join_limits set since_ms=0 where room_id=rid;end if;
  data:=public.baba_contest(team[i],'join',rid,args||password);
  assert data->>'hostSeat'='1' and data->>'state'='waiting','seat zero is not necessarily the host';
 end loop;
 assert public.baba_contest(team[1],'join',rid,args||password)->>'error'='CONTEST_FULL';
 assert public.baba_contest(team[3],'start',rid,'{}')->>'error'='CONTEST_HOST';
 update public.baba_rpg_profiles set revision=2 where member_id=team[4];
 data:=public.baba_contest(team[2],'start',rid,'{}');
 assert data->>'state'='waiting' and jsonb_array_length(data->'players')=3,'profile drift';
 assert not exists(select 1 from baba_raid.contest_players where room_id=rid and charged_at is not null),'no partial ticket charge';
 data:=public.baba_contest(team[4],'join',rid,args||password||'{"revision":2}');
 assert data->>'state'='waiting';
 data:=public.baba_contest(team[2],'start',rid,'{}');
 assert data->>'state'='playing' and (select count(*) from baba_raid.contest_players where room_id=rid and charged_at is not null)=4;
 assert (select lock_hash is null and lobby_messages='[]'::jsonb from baba_raid.contests where id=rid);
 assert public.baba_contest(team[3],'chat',rid,'{"text":"경기 중"}')->>'messages' is null;
 assert public.baba_contest(team[1],'join',rid,args||password)->>'error'='CONTEST_CLOSED';
 data:=public.baba_contest(team[1],'join',second_id,args);
 assert data->>'title'='다른 방';
 update baba_raid.contest_players set seen_ms=0 where room_id=second_id and member_id=team[6];
 data:=public.baba_contest(team[1],'read',second_id,'{}');
 assert data->>'hostSeat'='1' and jsonb_array_length(data->'players')=1,'stale host handoff';
 perform public.baba_contest(team[1],'leave',second_id,'{}');
 assert not exists(select 1 from baba_raid.contests where id=second_id),'last member closes room';
end
$test$;
rollback;
