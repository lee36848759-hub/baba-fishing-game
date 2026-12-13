-- Run in one transaction with the schema loaded and temporary fixture profiles only.
do $test$
declare
 n text; who text; i int; j int; r jsonb; rid uuid; entries jsonb;
 build jsonb:='{"lv":70,"power":5,"vital":140,"hero":"nami","rev":1}'; g jsonb; t bigint; res jsonb;
begin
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
   if not (r?'error') then raise exception 'duplicate admission'; end if;
  end loop;
 end loop;
end $test$;
select 'raid tests passed' as result;
