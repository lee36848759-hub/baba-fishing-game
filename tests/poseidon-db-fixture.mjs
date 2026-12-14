// Print a rollback-only PostgreSQL integration test. It uses only pg_temp data.
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const game=existsSync(new URL('./game/rpg/poseidon/species.js',import.meta.url))?'./game/':'../';
const migrations=game+'supabase/migrations/';
const local=existsSync(new URL('./poseidon.sql',import.meta.url));
const migration=read(local?'./poseidon.sql':migrations+readdirSync(new URL(migrations,import.meta.url))
  .find(file=>/^\d+_.+\.sql$/.test(file)&&read(migrations+file).includes('create function public.baba_poseidon_land(')));
const names=runInNewContext(read(game+'rpg/poseidon/species.js').split('// END IVORY DATA')[0]+'\nivorySpecies.map(f=>f.name)');
if(new Set(names).size!==60||names.some(name=>!migration.includes("'"+name+"'")))throw Error('Poseidon catalog drift');
const temp=sql=>sql.replace(/^(?:revoke|grant) .*;$/gmi,'').replaceAll('public.','pg_temp.')
 .replaceAll("SET search_path TO 'public','pg_temp'","SET search_path TO pg_temp,pg_catalog");
const dark=temp(read(migrations+'20261214100203_dark_sea_timed_fishing.sql').split('-- Only the authenticated')[0]);
const trigger=temp(read(migrations+'20261212153308_black_sea_episodes.sql')
 .match(/CREATE OR REPLACE FUNCTION public\.baba_record_treasure_news\(\)[\s\S]*?END \$function\$;/)[0]);
const masters=temp(read(migrations+'20261213030000_admin_journal.sql')
 .match(/create or replace view public\.baba_masters[\s\S]*?;/)[0]);
const sql=`begin;
set local search_path = pg_temp,pg_catalog;
create temporary table baba_rpg_profiles(member_id text primary key,revision bigint not null,state jsonb not null);
create temporary table baba_rpg_receipts(member_id text,action text,request_id uuid,result jsonb not null,
  primary key(member_id,action,request_id));
create temporary table baba_game_plays_v3(
  id uuid primary key,member_id text,nickname text,location text not null,species text,weight_kg numeric check(weight_kg>0),
  length_cm integer check(length_cm>0),score integer check(score>=0),started_at timestamptz not null,caught_at timestamptz,
  quota_generation bigint,bungman_free boolean,second_fish jsonb,
  constraint baba_game_plays_v3_location_check check(location in ('fishing','blackRoad'))
);
create temporary table baba_rpg_treasure_news(
  play_id uuid primary key,nickname text not null,item_id text not null,found_at timestamptz not null);
create temporary view baba_catalog as select 'fishing'::text as location,'plain'::text as species;
create temporary view baba_landed_fish as
 select id,member_id,nickname,location,species,weight_kg,length_cm,caught_at
 from pg_temp.baba_game_plays_v3 where caught_at is not null;
create temporary view baba_fish_discoveries as
 select member_id,location,species,caught_at from pg_temp.baba_landed_fish;
${masters}
${trigger}
create trigger ordinary_news after insert on pg_temp.baba_rpg_receipts
 for each row when (new.action='saveCatch') execute function pg_temp.baba_record_treasure_news();
${dark}
insert into pg_temp.baba_game_plays_v3
 (id,member_id,nickname,location,species,weight_kg,length_cm,score,started_at,caught_at,second_fish)
 values(gen_random_uuid(),'old','old','blackRoad','first',1,30,400,now()-interval '4 min',now(),
        '{"name":"second","kg":2,"cm":50}'::jsonb);
insert into pg_temp.baba_game_plays_v3
 (id,member_id,nickname,location,species,weight_kg,length_cm,score,started_at,caught_at,dark_catches)
 select gen_random_uuid(),'old','old','darkSea','first',1,30,400,now()-interval '4 min',now(),
        jsonb_agg(jsonb_build_object('name','fish'||n,'kg',1,'cm',30)) from generate_series(1,5)n;
${temp(migration)}
do $test$
declare
 who text:='fixture-'||gen_random_uuid()::text;
 ids uuid[];
 names text[]:=array(select species from pg_temp.baba_catalog where location='poseidonSea' order by species);
 rev bigint:=1;
 state_a jsonb:='{"active":"a","crew":{"a":{"xp":0}},"trips":{"unrelated":"unchanged"}}';
 state_b jsonb;
 ticket jsonb;
 queued jsonb;
 result jsonb;
 response jsonb;
 bad jsonb;
 base_time timestamptz;
 total integer;
begin
 if array_length(names,1) is distinct from 60
    or (select count(*) from pg_temp.baba_catalog where location='darkSea')<>50
    or (select count(*) from pg_temp.baba_landed_fish where location='blackRoad')<>2
    or (select count(*) from pg_temp.baba_landed_fish where location='darkSea')<>5 then
    raise exception 'old discoveries changed';
 end if;
 insert into pg_temp.baba_rpg_profiles values(who,rev,state_a);
 for round_no in 0..19 loop
  ids:=array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];
  ticket:=null;
  for n in reverse 3..1 loop
   ticket:=jsonb_build_object('loc','poseidonSea','hero','a','stage',n,'champion',true,'mega',n=3,
     'name',names[3*round_no+n],'kg',n,'cm',100+n,'score',1000+110*n,'price',200*n,
     'drop',case n when 1 then 'a1' when 2 then 'a2' else 'a3' end,'announce',n<>2 or round_no<>0)
     || case when ticket is null then '{}'::jsonb else jsonb_build_object('nextFight',ticket) end;
  end loop;
  state_a:=jsonb_set(state_a,array['trips',ids[1]::text],ticket);
  update pg_temp.baba_rpg_profiles set state=state_a where member_id=who;
  insert into pg_temp.baba_game_plays_v3
   (id,member_id,nickname,location,species,weight_kg,length_cm,score,started_at)
   values(ids[1],who,'mock','poseidonSea',ticket->>'name',1,101,1110,clock_timestamp());
  insert into pg_temp.baba_rpg_receipts values(who,'start',ids[1],jsonb_build_object('catch',ticket-'nextFight'));
  for n in 1..3 loop
   total:=3*round_no+n;
   ticket:=state_a->'trips'->(ids[n]::text);
   state_b:=jsonb_set(state_a #- array['trips',ids[n]::text],'{crew,a,xp}',to_jsonb(total*2));
   result:=jsonb_build_object('poseidonStage',n,'landedDrop',ticket->'drop','announce',ticket->'announce');
   if n<3 then
    queued:=ticket->'nextFight'||jsonb_build_object('poseidonPlayId',ids[1]);
    state_b:=jsonb_set(state_b,array['trips',ids[n+1]::text],queued);
    result:=result||jsonb_build_object('nextPlayId',ids[n+1],'nextFight',queued-'nextFight');
   else
    state_b:=jsonb_set(state_b,'{crew,a,poseidonEncountered}','true');
    result:=result||'{"poseidonComplete":true}'::jsonb;
   end if;
   if round_no=0 then
    if n=1 then
     begin
      update pg_temp.baba_game_plays_v3 set caught_at=clock_timestamp() where id=ids[1];
      raise exception 'ordinary save bypass succeeded' using errcode='XX000';
     exception when check_violation then null;
     end;
     update pg_temp.baba_game_plays_v3 set started_at=clock_timestamp()-interval '25 hours' where id=ids[1];
     begin
      perform pg_temp.baba_poseidon_land(who,rev,state_b,ids[n],result);
      raise exception 'expired play succeeded' using errcode='XX000';
     exception when sqlstate 'P0001' then if sqlerrm<>'INVALID_OR_EXPIRED_PLAY' then raise; end if;
     end;
     update pg_temp.baba_game_plays_v3 set started_at=clock_timestamp() where id=ids[1];
    end if;
    begin
     perform pg_temp.baba_poseidon_land(who,rev-1,state_b,ids[n],result);
     raise exception 'stale revision succeeded' using errcode='XX000';
    exception when sqlstate 'P0001' then if sqlerrm<>'RPG_CONFLICT' then raise; end if;
    end;
    begin
     perform pg_temp.baba_poseidon_land('wrong-'||who,rev,state_b,ids[n],result);
     raise exception 'wrong owner succeeded' using errcode='XX000';
    exception when sqlstate 'P0001' then if sqlerrm<>'INVALID_OR_EXPIRED_PLAY' then raise; end if;
    end;
    foreach bad in array array[
      result||'{"poseidonStage":4}'::jsonb, result||'{"landedDrop":"fake"}'::jsonb,
      result||jsonb_build_object('nextPlayId',ids[n]),
      case when n<3 then result||'{"nextFight":{"stage":4}}'::jsonb else result-'poseidonComplete' end
    ] loop
      begin
       perform pg_temp.baba_poseidon_land(who,rev,state_b,ids[n],bad);
       raise exception 'bad transition accepted %',bad using errcode='XX000';
      exception when sqlstate 'P0001' then if sqlerrm<>'INVALID_OR_EXPIRED_PLAY' then raise; end if;
      end;
    end loop;
    if n=2 then
     update pg_temp.baba_rpg_profiles set state=jsonb_set(state_a,array['trips',ids[n]::text,'name'],to_jsonb(names[1])) where member_id=who;
     begin
      perform pg_temp.baba_poseidon_land(who,rev,state_b,ids[n],result);
      raise exception 'duplicate fish accepted' using errcode='XX000';
     exception when sqlstate 'P0001' then if sqlerrm<>'INVALID_OR_EXPIRED_PLAY' then raise; end if;
     end;
     update pg_temp.baba_rpg_profiles set state=state_a where member_id=who;
    end if;
   end if;
   response:=pg_temp.baba_poseidon_land(who,rev,state_b,ids[n],result);
   if response is distinct from result
     or pg_temp.baba_poseidon_land(who,rev,state_a,ids[n],'{}') is distinct from result
     or not exists(select from pg_temp.baba_rpg_profiles where member_id=who and revision=rev+1 and state=state_b)
     or (select count(*) from pg_temp.baba_landed_fish where id=ids[1])<>n
     or not exists(select from pg_temp.baba_landed_fish where id=ids[1] and species=names[total] and weight_kg=n and length_cm=100+n)
     or (select count(*) from pg_temp.baba_rpg_treasure_news)<>total-(case when total>=2 then 1 else 0 end)
     or exists(select from pg_temp.baba_masters where member_id=who and location='poseidonSea')<>(total=60) then
     raise exception 'wrong receipt, landing, news, master, or saved state at stage %, catch %',n,total;
   end if;
   if n=1 then
     select caught_at into base_time from pg_temp.baba_game_plays_v3 where id=ids[1];
   elsif (select caught_at from pg_temp.baba_game_plays_v3 where id=ids[1]) is distinct from base_time then
     raise exception 'first catch timestamp changed';
   end if;
   rev:=rev+1; state_a:=state_b;
  end loop;
 end loop;
 if state_a->'trips'<>'{"unrelated":"unchanged"}'::jsonb or
    (select count(*) from pg_temp.baba_game_plays_v3 where member_id=who)<>20 then
   raise exception 'unexpected fourth encounter or extra trip';
 end if;
end $test$;
select 'ok' as status,
 (select count(*) from pg_temp.baba_game_plays_v3 where location='poseidonSea') as attempts,
 (select count(*) from pg_temp.baba_landed_fish where location='poseidonSea') as caught,
 (select count(*) from pg_temp.baba_rpg_receipts where action='saveCatch') as receipts,
 (select count(*) from pg_temp.baba_rpg_treasure_news) as news,
 (select count(*) from pg_temp.baba_masters where location='poseidonSea') as masters;
rollback;`;
if (/\b(?:public|auth|net|storage)\.|\b(?:grant|revoke|commit)\b/.test(sql)) throw Error('fixture should only use pg_temp');
process.stdout.write(sql+'\n');
