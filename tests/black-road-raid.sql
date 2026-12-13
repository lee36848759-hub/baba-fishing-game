-- Run in one transaction with the schema loaded and temporary fixture profiles only.
do $test$
declare
 n text; who text; i int; j int; r jsonb; rid uuid; entries jsonb;
 build jsonb:='{"lv":70,"power":5,"vital":140,"hero":"nami","rev":1}'; g jsonb; t bigint; res jsonb;
begin
 if pg_temp.admission_open('2026-12-14 11:59:59.999999+09')
   or not pg_temp.admission_open('2026-12-14 12:00:00+09')
   or not pg_temp.admission_open('2026-12-14 14:00:00+09')
   or not pg_temp.admission_open('2026-12-14 21:59:59.999999+09')
   or pg_temp.admission_open('2026-12-14 22:00:00+09') then raise exception 'KST boundary'; end if;
 for j in 0..3 loop
  n:=gen_random_uuid()::text; entries:='{}';
  for i in 1..3 loop
   who:=n||i;
   insert into pg_temp.mock_profiles(member_id,state,revision) values(who,'{"active":"nami","xpCurveVersion":5,"crew":{"nami":{"bag":{},"xp":1476,"coins":100}}}',1);
   r:=pg_temp.raid_call(who,'test'||i,case when i=1 then 'create' else 'join' end,
    jsonb_build_object('id',rid,'build',build,'locked',true,'code',r->>'code'));
   if r->>'phase' is distinct from 'wait' then raise exception 'create/join %',r; end if;
   rid:=(r->>'id')::uuid;
   r:=pg_temp.raid_call(who,'test'||i,'ready',jsonb_build_object('id',rid,'build',build,'ready',true));
   entries:=entries||jsonb_build_object(who,jsonb_build_object('rev',1,'loot','[["a0"],["a2","a2"]]'::jsonb));
  end loop;
  res:=pg_temp.raid_call(n||4,'4th','join',jsonb_build_object('build',build,'code',r->>'code'));
  if not res?'error' then raise exception 'fourth seat'; end if;
  r:=pg_temp.raid_call(n||1,'leader','prepare',jsonb_build_object('id',rid));
  if jsonb_array_length(r->'members') is distinct from 3 then raise exception 'prepare %',r; end if;
  r:=pg_temp.raid_call(n||1,'leader','start',jsonb_build_object('id',rid,'entries',entries,'fish','방어','boss','대왕돗돔'));
  if r->>'phase' is distinct from 'fight' or r#>>'{party,0,m}' is not null or r?'loot' then raise exception 'start %',r; end if;
  select game into g from pg_temp.rooms where id=rid; t:=(g->>'go')::bigint;
  if j=0 then
   res:=pg_temp.advance(g,t+1201,0,'reel',true);
   if res->>'reason' is distinct from 'time' then raise exception 'timeout'; end if;
   res:=g;
   for i in 0..2 loop res:=pg_temp.advance(res,t+45,i,'drag',true); end loop;
   if (res->>'stun')::bigint<>t+85 then raise exception 'combo'; end if;
   res:=g;
   for step in 0..600 loop
    for seat_no in 0..2 loop
     res:=pg_temp.advance(res,t+step*2,seat_no,
       case when (res->'party'->seat_no->>'ten')::int>56 or (res->>'rush')::bigint>t+step*2 then 'drag' else 'reel' end,
       (t+step*2-(res->>'go')::bigint)%60=46);
    end loop;
    exit when res->>'phase'<>'fight';
   end loop;
   if res->>'phase' is distinct from 'win' then raise exception 'playthrough %',res; end if;
  end if;
  g:=pg_temp.advance(g,t,0,'reel',false);
  g:=pg_temp.advance(g,t+4,1,'drag',false);
  if (g->>'hp')::int<>1880 then raise exception 'hold %',g; end if;
  g:=g||jsonb_build_object('rush',t+16,'target',-1);
  for i in 0..j-1 loop
   g:=jsonb_set(g,array['party',i::text,'ten'],'99');
   g:=jsonb_set(g,array['party',i::text,'act'],'"reel"');
  end loop;
  g:=pg_temp.advance(g,t+5,2,'drag',false);
  if j=3 then
   if g->>'phase'<>'loss' then raise exception 'all down %',g; end if;
   continue;
  end if;
  if j>0 and g#>>'{party,0,down}'<>'1' then raise exception 'snap'; end if;
  t:=floor(extract(epoch from clock_timestamp())*4);
  for i in 0..2 loop
   g:=jsonb_set(g,array['party',i::text,'score'],to_jsonb(100+i));
   g:=jsonb_set(g,array['party',i::text,'seen'],to_jsonb(t));
  end loop;
  for i in 1..2 loop
   update pg_temp.rooms set game=g||jsonb_build_object('go',t-20,'t',t,'rush',0,'hp',1,'next',t+50) where id=rid;
   r:=pg_temp.raid_call(n||3,'last','sync',jsonb_build_object('id',rid,'hook',true));
   select game into g from pg_temp.rooms where id=rid;
   if j>0 and g#>>'{party,0,down}'<>'1' then raise exception 'revived'; end if;
  end loop;
  if r->>'phase' is distinct from 'win' then raise exception 'no win %',r; end if;
  r:=pg_temp.raid_call(n||3,'last','sync',jsonb_build_object('id',rid,'hook',true));
  for i in 1..3 loop
   select state#>'{crew,nami}' into res from pg_temp.mock_profiles where member_id=n||i;
   if i<=j then
    if res->>'coins'<>'100' or res->>'xp'<>'1476' or res->'bag'<>'{}' then raise exception 'paid loser %',res; end if;
   elsif (res->>'coins')::int<>2100+i*1000 or (res->>'xp')::int<>1476+(array[5,10,20])[i] or res#>>'{bag,a2}' is distinct from '2' or res#>>'{bag,a0}' is distinct from '1' then
    raise exception 'wrong reward % %',res,r;
   end if;
   perform pg_temp.raid_call(n||i,'test','leave',jsonb_build_object('id',rid));
   r:=pg_temp.raid_call(n||i,'test','create',jsonb_build_object('build',build));
   if r->>'phase' is distinct from 'wait' then raise exception 'second admission %',r; end if;
   perform pg_temp.raid_call(n||i,'test','leave',jsonb_build_object('id',r->>'id'));
  end loop;
  -- For the last party use a new teammate alongside two returning members.
  if j=2 then
   insert into pg_temp.mock_profiles select n||4,state,revision from pg_temp.mock_profiles where member_id=n||3;
   perform set_config('test.raid_clock','2026-12-14 21:59:59+09',true);
  end if;
  for i in 1..3 loop
   who:=n||case when j=2 and i=3 then 4 else i end;
   r:=pg_temp.raid_call(who,'test','poll','{}');
   if (r->>'leftToday')::int is distinct from (case when j=2 and i=3 then 2 else 1 end) then raise exception 'personal count %',r; end if;
   select jsonb_set(build,'{rev}',to_jsonb(revision)) into build from pg_temp.mock_profiles where member_id=who;
   entries:=entries||jsonb_build_object(who,jsonb_build_object('rev',build->'rev','loot','[[],[]]'::jsonb));
   r:=pg_temp.raid_call(who,'test',case when i=1 then 'create' else 'join' end,jsonb_build_object('id',rid,'build',build));
   if r->>'phase' is distinct from 'wait' then raise exception 'second entry %',r; end if;
   rid:=(r->>'id')::uuid;
   perform pg_temp.raid_call(who,'test','ready',jsonb_build_object('id',rid,'build',build,'ready',true));
  end loop;
  build:=jsonb_set(build,'{rev}','1');
  r:=pg_temp.raid_call(n||1,'host','start',jsonb_build_object('id',rid,'entries',entries,'fish','방어','boss','대왕돗돔'));
  if r->>'phase' is distinct from 'fight' then raise exception 'second start %',r; end if;
  if j=2 then
   perform set_config('test.raid_clock','2026-12-14 22:00:05+09',true);
   r:=pg_temp.raid_call(n||1,'host','sync',jsonb_build_object('id',rid,'act','reel'));
   if r->>'phase' is distinct from 'fight' then raise exception 'truncated fight %',r; end if;
   r:=pg_temp.raid_call(n||'late','late','create',jsonb_build_object('build',build,'hour',14));
   if not r?'error' then raise exception 'late create'; end if;
  end if;
  update pg_temp.rooms set game=game||'{"end":1,"t":0}' where id=rid;
  perform pg_temp.raid_call(n||1,'host','sync',jsonb_build_object('id',rid));
  perform pg_temp.raid_call(n||1,'host','leave',jsonb_build_object('id',rid));
  r:=pg_temp.raid_call(n||1,'host','poll','{}');
  if r->>'leftToday' is distinct from '0' or r#>>'{history,0,attempt}' is distinct from '2'
    or r#>>'{history,1,attempt}' is distinct from '1' then raise exception 'wrong history %',r; end if;
  r:=pg_temp.raid_call(n||1,'host','create',jsonb_build_object('build',build));
  if not r?'error' then raise exception 'third attempt'; end if;
  perform set_config('test.raid_clock','2026-12-15 12:00:00+09',true);
  r:=pg_temp.raid_call(n||1,'host','poll','{}');
  if r->>'leftToday' is distinct from '2' or r->>'used' is distinct from 'false' then raise exception 'reset %',r; end if;
  perform set_config('test.raid_clock','2026-12-14 14:00:00+09',true);
 end loop;
end $test$;
select 'raid tests passed' as result;
