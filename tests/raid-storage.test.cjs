// node tests/raid-storage.test.cjs [path/to/worker-migration.sql] | psql -X -v ON_ERROR_STOP=1
// Isolated storage contract test. It models 10 simultaneously active rooms in
// a single transaction. The network load test separately exercises concurrency.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const migrations = path.join(__dirname, '..', 'supabase', 'migrations');
const read = name => fs.readFileSync(path.resolve(migrations, name), 'utf8');
const first = read('20261213185530_black_road_three_player_raid.sql');
const hours = read('20261213192000_black_road_raid_test_hours.sql');
const override = process.argv[2] || process.env.RAID_STORAGE_SQL;
const migration = override ? path.resolve(override)
  : fs.readdirSync(migrations).find(name => name.endsWith('_raid_worker_storage.sql'));
if (!migration) throw Error('Supply the raid worker migration path.');
const worker = read(migration);
const tables = first.slice(first.indexOf('create table'), first.indexOf('alter table'));
const original = first.slice(first.indexOf('-- One tick'), first.indexOf('revoke all on all functions'));
const schedule = hours.slice(0, hours.indexOf('create or replace function public.baba_black_raid'));

// A private clock makes lease expiry deterministic. Namespace the advisory
// lock keys to keep even the lobby lock unrelated to the live game.
const isolated = [tables,original,schedule,worker].join('\n')
  .replace(/^(?:grant|revoke)\b[^;]+;/gim, '')
  .replace(/create table baba_raid\./gi, 'create temporary table ')
  .replace(/\b(?:now|clock_timestamp)\(\)/gi, "current_setting('test.raid_clock')::timestamptz")
  .replaceAll('public.baba_rpg_profiles','pg_temp.mock_profiles')
  .replaceAll('public.baba_rpg_member_names','pg_temp.mock_names')
  .replaceAll('public.baba_black_raid','pg_temp.baba_black_raid')
  .replaceAll('public.baba_raid_claim','pg_temp.baba_raid_claim')
  .replaceAll('public.baba_raid_save','pg_temp.baba_raid_save')
  .replaceAll('baba_raid.', 'pg_temp.')
  .replaceAll("'baba.blackRoad.rooms'", "'test.worker.temporary.rooms'")
  .replaceAll('hashtextextended(other_id,311)',"hashtextextended('fixture.' || other_id,311)")
  .replaceAll('hashtextextended(who,311)',"hashtextextended('fixture.' || who,311)");

const sql = `begin;
set local search_path = pg_temp, pg_catalog;
set local time zone 'UTC';
set local test.raid_clock = '2026-12-14 14:00:00+09';
create temporary table mock_profiles(member_id text primary key, state jsonb, revision bigint);
create temporary table mock_names(member_id text primary key,nickname text);
create temporary table fixtures(slot int primary key, rid uuid, leader text, original jsonb);
${isolated}

do $setup$
declare
  slot_no int; i int; who text; n text; rid uuid; r jsonb; entries jsonb;
  build jsonb:='{"lv":70,"power":5,"vital":140,"hero":"nami","rev":1}';
begin
  for slot_no in 1..10 loop
    n:='fixture-'||slot_no||'-'; entries:='{}'; rid:=null; r:=null;
    for i in 1..3 loop
      who:=n||i;
      insert into pg_temp.mock_profiles values(who,'{"active":"nami","crew":{"nami":{"bag":{},"xp":1476,"coins":100}}}',1);
      r:=pg_temp.baba_black_raid(who,'test'||i,case when i=1 then 'create' else 'join' end,
         jsonb_build_object('id',rid,'build',build,'locked',true,'code',r->>'code'));
      if r->>'phase' is distinct from 'wait' then raise exception 'could not seat: %',r; end if;
      rid:=(r->>'id')::uuid;
      r:=pg_temp.baba_black_raid(who,'test'||i,'ready',jsonb_build_object('id',rid,'build',build,'ready',true));
      if r->>'phase' is distinct from 'wait' then raise exception 'could not ready: %',r; end if;
      entries:=entries||jsonb_build_object(who,jsonb_build_object('rev',1,'loot','[["a0"],["a2","a2"]]'::jsonb));
    end loop;
    r:=pg_temp.baba_black_raid(n||1,'test1','start',
      jsonb_build_object('id',rid,'entries',entries,'fish','방어','boss','대왕돗돔'));
    if r->>'phase' is distinct from 'fight' then raise exception 'could not start: %',r; end if;
    insert into pg_temp.fixtures select slot_no,id,n||1,game from pg_temp.rooms where id=rid;
  end loop;
  if (select count(*) from pg_temp.runs where result='fight')<>30 then raise exception 'expected 30 players'; end if;
end $setup$;

do $verify$
declare
  f record; g jsonb; ack jsonb; reply jsonb; p jsonb;
  owner_id uuid; follower_id uuid; seat_id text; i int; epoch bigint; t bigint;
  seq bigint; previous_stage int; replay_count int:=0; stage_count int:=0;
  base_time timestamptz:='2026-12-14 14:00:00+09';
begin
  for f in select * from pg_temp.fixtures order by slot loop
    perform set_config('test.raid_clock',base_time::text,true);
    owner_id:=gen_random_uuid(); follower_id:=gen_random_uuid();
    seat_id:=f.original#>>'{party,1,m}';
    ack:=pg_temp.baba_raid_claim(f.rid,'unseated',owner_id);
    if ack->>'status' is distinct from 'invalid' then raise exception 'unauthorized claim'; end if;
    ack:=pg_temp.baba_raid_claim(f.rid,f.leader,owner_id);
    if not coalesce(ack @> '{"status":"owner","seq":0,"epoch":1}',false)
       or ack->'game' is distinct from f.original then raise exception 'first owner %',ack; end if;
    ack:=pg_temp.baba_raid_claim(f.rid,seat_id,follower_id);
    if ack->>'status' is distinct from 'follower' then raise exception 'second owner'; end if;
    reply:=pg_temp.baba_raid_save(f.rid,follower_id,1,1,f.original);
    if reply->>'status' is distinct from 'lost' then raise exception 'follower write'; end if;
    reply:=pg_temp.baba_black_raid(f.leader,'test1','sync',jsonb_build_object('id',f.rid,'hook',true));
    if reply->>'error' is null then raise exception 'legacy sync accepted'; end if;

    t:=(f.original->>'t')::bigint;
    perform set_config('test.raid_clock',(base_time+interval '5 seconds')::text,true);
    g:=pg_temp.advance(f.original,t+20,0,'reel',false);
    ack:=pg_temp.baba_raid_save(f.rid,owner_id,1,1,g);
    if ack->>'status' is distinct from 'ok' or ack->'game' is distinct from g
       or ack->>'seq' is distinct from '1' then raise exception 'checkpoint %',ack; end if;
    reply:=pg_temp.baba_black_raid(f.leader,'test1','poll','{}');
    if reply->>'t' is distinct from g->>'t' or reply#>>'{party,0,m}' is not null or reply?'loot'
       or reply#>>'{party,0,attempt}' is not null then raise exception 'poll leaked or changed'; end if;

    perform set_config('test.raid_clock',(base_time+interval '14 seconds')::text,true);
    reply:=pg_temp.baba_raid_save(f.rid,owner_id,1,2,g);
    if reply->>'status' is distinct from 'lost' then raise exception 'expired lease accepted'; end if;
    ack:=pg_temp.baba_raid_claim(f.rid,seat_id,follower_id);
    if not coalesce(ack @> '{"status":"owner","seq":0,"epoch":2}',false)
       or ack->'game' is distinct from g then raise exception 'failover lost checkpoint'; end if;
    epoch:=(ack->>'epoch')::bigint;
    reply:=pg_temp.baba_raid_save(f.rid,owner_id,1,1,g);
    if reply->>'status' is distinct from 'lost' then raise exception 'demoted worker'; end if;
    reply:=pg_temp.baba_raid_save(f.rid,follower_id,1,1,g);
    if reply->>'status' is distinct from 'lost' then raise exception 'stale epoch'; end if;
    reply:=pg_temp.baba_raid_save(f.rid,follower_id,epoch,2,g);
    if reply->>'status' is distinct from 'lost' then raise exception 'skipped sequence'; end if;
    reply:=pg_temp.baba_raid_save(f.rid,follower_id,epoch,1,jsonb_set(g,'{party,1,m}','"intruder"'));
    if reply->>'status' is distinct from 'lost' then raise exception 'wrong seat'; end if;
    reply:=pg_temp.baba_raid_save(f.rid,follower_id,epoch,1,g||'{"end":999999999999}');
    if reply->>'status' is distinct from 'lost' then raise exception 'changed deadline'; end if;
    reply:=pg_temp.baba_raid_save(f.rid,follower_id,epoch,1,g||'{"phase":"win","stage":2,"hp":0}');
    if reply->>'status' is distinct from 'lost' then raise exception 'skipped stage'; end if;

    -- Feed the production SQL reference simulation through the new persistence
    -- boundary. Save every 5s and immediately at each stage and terminal state.
    seq:=0;
    for step in 0..570 loop
      previous_stage:=(g->>'stage')::int;
      for i in 0..2 loop
        g:=pg_temp.advance(g,t+56+2*step,i,
          case when (g->'party'->i->>'ten')::int>56 or (g->>'rush')::bigint>t+56+2*step
               then 'drag' else 'reel' end,
          (t+56+2*step-(g->>'go')::bigint)%60=46);
        exit when (g->>'stage')::int<>previous_stage or g->>'phase'<>'fight';
      end loop;
      if step%10=0 or (g->>'stage')::int<>previous_stage or g->>'phase'<>'fight' then
        perform set_config('test.raid_clock',(base_time+interval '14 seconds'+step*interval '500 milliseconds')::text,true);
        seq:=seq+1;
        ack:=pg_temp.baba_raid_save(f.rid,follower_id,epoch,seq,g);
        if ack->>'status' is distinct from 'ok' or (ack->>'seq')::bigint is distinct from seq
           then raise exception 'snapshot rejected % %',seq,ack; end if;
        if (g->>'stage')::int<>previous_stage or g->>'phase'<>'fight' then
          reply:=pg_temp.baba_raid_save(f.rid,follower_id,epoch,seq,g);
          if reply->>'status' is distinct from 'ok' or reply->'game' is distinct from ack->'game'
             then raise exception 'lost response did not replay'; end if;
          replay_count:=replay_count+1;
          if previous_stage=1 and (g->>'stage')::int=2 then
            stage_count:=stage_count+1;
            if (g->>'t')::bigint is distinct from t+122 then raise exception 'stage timing diverged'; end if;
            if exists(select from pg_temp.runs a where a.room=f.rid and
                (a.result<>'fight' or a.prize<>'["a0"]'::jsonb or a.coins<>0 or a.xp<>0))
               then raise exception 'stage one reward'; end if;
          end if;
        end if;
        g:=ack->'game';
      end if;
      exit when g->>'phase'<>'fight';
    end loop;

    if g->>'phase' is distinct from 'win' then raise exception 'room % did not win: %',f.slot,g; end if;
    -- Expected values are from engine.mjs for this same input trace.
    if (g->>'t')::bigint is distinct from t+393 or
       jsonb_build_array(g#>'{party,0,score}',g#>'{party,1,score}',g#>'{party,2,score}')
       is distinct from '[2845,2848,2835]'::jsonb then raise exception 'JS / SQL mismatch: %',g; end if;
    reply:=pg_temp.baba_raid_save(f.rid,follower_id,epoch,seq-1,g);
    if reply->>'status' is distinct from 'lost' then raise exception 'stale sequence'; end if;
    reply:=pg_temp.baba_raid_save(f.rid,follower_id,epoch,seq+1,g);
    if reply->>'status' is distinct from 'lost' then raise exception 'overwrite win'; end if;
    reply:=pg_temp.baba_raid_claim(f.rid,f.leader,owner_id);
    if reply->>'status' is distinct from 'ended' or reply->'game' is distinct from g
       then raise exception 'final state on rejoin'; end if;
    for i in 0..2 loop
      p:=g->'party'->i;
      reply:=pg_temp.baba_black_raid(p->>'m','test','poll','{}');
      if reply->>'phase' is distinct from 'win' or (reply->>'me')::int is distinct from i
         or reply#>>'{party,0,m}' is not null then raise exception 'public result'; end if;
      perform pg_temp.baba_black_raid(p->>'m','test','leave',jsonb_build_object('id',f.rid));
    end loop;
  end loop;

  if stage_count<>10 or replay_count<>20 or exists(select from pg_temp.seats)
     then raise exception 'missing transitions or cleanup'; end if;
  if (select count(*) from pg_temp.runs)<>30 or exists(
    select from pg_temp.runs a left join pg_temp.mock_profiles u using(member_id)
    where a.result<>'win' or a.attempt<>1 or a.finished is null or a.place is null
      or a.place not in (1,2,3) or a.coins<>6000-1000*a.place or a.xp<>(array[20,10,5])[a.place]
      or a.prize<>'["a0","a2","a2"]'::jsonb or u.revision is distinct from 3
      or u.state#>'{crew,nami,bag}' is distinct from '{"a0":1,"a2":2}'::jsonb
      or (u.state#>>'{crew,nami,coins}')::int is distinct from 100+a.coins
      or (u.state#>>'{crew,nami,xp}')::int is distinct from 1476+a.xp
  ) then raise exception 'incorrect, missing or duplicate payout'; end if;
end $verify$;

select count(distinct room) as rooms, count(*) as players, count(*) filter(where result='win') as settled,
       (select count(*) from pg_temp.rooms where owner_epoch=2) as takeovers,
       sum(coins) as coins, sum(xp) as xp, 'passed' as storage_tests
from pg_temp.runs;
rollback;
`;

const statements = sql.replace(/--[^\n]*/g,'').split(';').map(s=>s.trim());
const allowedDDL = /^(?:create\s+temporary\s+table\s+\w+\s*\(|create\s+(?:or\s+replace\s+)?function\s+pg_temp\.\w+\s*\(|create\s+(?:unique\s+)?index\s+\w+\s+on\s+pg_temp\.\w+\s*\(|alter\s+table\s+pg_temp\.\w+\b)/i;
if (/\b(?:public|baba_raid)\s*\./i.test(sql)
    || statements.some(s => /^(?:create|alter|truncate|drop|comment|grant|revoke|commit|end transaction|execute)\b/i.test(s) && !allowedDDL.test(s))
    || !sql.startsWith('begin;') || !sql.endsWith('rollback;\n')) {
  throw Error('Only transaction-scoped temporary objects are allowed.');
}
process.stdout.write(sql);
