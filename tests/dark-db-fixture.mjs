// Prints a rollback-only SQL test script. Every object used here is temporary.
import {readFileSync} from 'node:fs';
const migration = readFileSync(new URL('../supabase/migrations/20261214100203_dark_sea_timed_fishing.sql', import.meta.url), 'utf8')
  .replace(/^(?:revoke|grant) .*;$/gmi, '')
  .replaceAll('public.', 'pg_temp.');
const news = readFileSync(new URL('../supabase/migrations/20261214101606_dark_sea_treasure_news.sql',import.meta.url),'utf8')
  .replace(/^(?:revoke|grant) .*;$/gmi, '')
  .replaceAll('public.', 'pg_temp.');
const sixFish = readFileSync(new URL('../supabase/migrations/20261216081500_dark_sea_six_fish.sql',import.meta.url),'utf8')
  .replaceAll('public.', 'pg_temp.');
const setup = `begin;
set local search_path = pg_temp,pg_catalog;
create temporary table baba_rpg_profiles (member_id text primary key,revision bigint not null,state jsonb not null);
create temporary table baba_rpg_receipts (member_id text,action text,request_id uuid,result jsonb not null,
  primary key(member_id,action,request_id));
create temporary table baba_game_plays_v3 (
  id uuid primary key,member_id text,nickname text,location text not null,species text,weight_kg numeric check(weight_kg>0),
  length_cm integer check(length_cm>0),score integer check(score>=0),started_at timestamptz not null,caught_at timestamptz,
  quota_generation bigint,bungman_free boolean,second_fish jsonb,
  constraint baba_game_plays_v3_location_check check(location in ('fishing','blackRoad'))
);
create temporary view baba_catalog as select 'fishing'::text as location,'plain'::text as species;
create temporary view baba_landed_fish as
 select id,member_id,nickname,location,species,weight_kg,length_cm,caught_at
 from pg_temp.baba_game_plays_v3 where caught_at is not null;
create temporary view discoveries as
 select member_id,location,species,caught_at from pg_temp.baba_landed_fish;
insert into pg_temp.baba_game_plays_v3
 (id,member_id,nickname,location,species,weight_kg,length_cm,score,started_at,caught_at,second_fish)
 values(gen_random_uuid(),'mock-old','old','blackRoad','first',1,30,400,now()-interval '4 min',now(),
        '{"name":"second","kg":2,"cm":50}'::jsonb);
${migration}

create temporary table baba_rpg_treasure_news(
  play_id uuid primary key, nickname text, item_id text, found_at timestamptz);
${news}
${sixFish}`;

const cases = (version,goal) => `
do $test$
declare
 who text:='mock-dark-'||gen_random_uuid()::text;
 pid uuid:=gen_random_uuid();
 lost_id uuid:=gen_random_uuid();
 quit_id uuid:=gen_random_uuid();
 names text[] := array(select species from pg_temp.baba_catalog where location='darkSea' order by species);
 pending jsonb:='{"loc":"darkSea","hero":"heroA","dark":{"v":${version}}}';
 initial jsonb:=jsonb_build_object(
   'active','heroA','crew','{"heroA":{"xp":100,"fish":[]}}'::jsonb,
   'trips',jsonb_build_object(pid::text,pending,lost_id::text,pending,quit_id::text,pending,'other','keep'));
 target jsonb;
 catches jsonb;
 won jsonb;
 bad jsonb;
 lost jsonb:='{"completed":false,"abandoned":false,"count":${goal-1},"xp":0,"catches":[]}';
 quit jsonb:='{"completed":false,"abandoned":true,"count":9,"xp":0,"catches":[]}';
 result jsonb;
begin
 if (select count(*) from pg_temp.baba_catalog where location='darkSea')<>50
    or (select count(*) from pg_temp.baba_catalog where location='fishing')<>1
    or (select count(*) from pg_temp.baba_landed_fish where location='blackRoad')<>2 then
   raise exception 'catalog or old two-fish landing changed';
 end if;
 insert into pg_temp.baba_rpg_profiles values(who,1,initial);
 insert into pg_temp.baba_game_plays_v3
   (id,member_id,nickname,location,species,weight_kg,length_cm,score,started_at)
   select play,who,'mock','darkSea',names[1],1,20,300,clock_timestamp()
   from unnest(array[pid,lost_id,quit_id]) q(play);
 select jsonb_agg(jsonb_build_object('name',names[n],'kg',1,'cm',30-n,
                      'price',100,'score',100+10*(30-n)) order by n)
   into catches from generate_series(1,${goal}) n;
 target:=jsonb_set(jsonb_set(initial,'{crew,heroA,xp}','600'),'{crew,heroA,fish}',catches);
 won:=jsonb_build_object('completed',true,'abandoned',false,'count',${goal},'xp',500,'catches',catches,
    'moonScales',1,'darkDrops','["eclipseRing","predatorNecklace","fullMoonJig"]'::jsonb);
 begin
   perform pg_temp.baba_dark_finish(who,1,target,pid,won);
   raise exception 'early finish succeeded' using errcode='XX000';
 exception when sqlstate 'P0001' then if sqlerrm<>'DARK_TOO_EARLY' then raise; end if;
 end;
 update pg_temp.baba_game_plays_v3 set started_at=clock_timestamp()-interval '25 hours' where id=pid;
 begin
   perform pg_temp.baba_dark_finish(who,1,target,pid,won);
   raise exception 'expired finish succeeded' using errcode='XX000';
 exception when sqlstate 'P0001' then if sqlerrm<>'INVALID_OR_EXPIRED_PLAY' then raise; end if;
 end;
 update pg_temp.baba_game_plays_v3 set started_at=clock_timestamp()-interval '121 seconds' where id in (pid,lost_id);
 begin
   update pg_temp.baba_game_plays_v3 set caught_at=clock_timestamp() where id=pid;
   raise exception 'single landing bypass succeeded' using errcode='XX000';
 exception when check_violation then null;
 end;
 begin
   perform pg_temp.baba_dark_finish(who,0,target,pid,won);
   raise exception 'stale revision succeeded' using errcode='XX000';
 exception when sqlstate 'P0001' then if sqlerrm<>'RPG_CONFLICT' then raise; end if;
 end;
 update pg_temp.baba_game_plays_v3 set member_id='other' where id=pid;
 begin
   perform pg_temp.baba_dark_finish(who,1,target,pid,won);
   raise exception 'wrong player succeeded' using errcode='XX000';
 exception when sqlstate 'P0001' then if sqlerrm<>'INVALID_OR_EXPIRED_PLAY' then raise; end if;
 end;
 update pg_temp.baba_game_plays_v3 set member_id=who where id=pid;
 foreach bad in array array[
   won||jsonb_build_object('count',${goal-1},'catches',catches - (-1)), won||'{"abandoned":true}'::jsonb,
   jsonb_set(won,'{catches,4,name}','"other"'), jsonb_set(won,'{catches,1,score}','1'),
   won||'{"count":${goal+1}}'::jsonb, lost||'{"xp":1}'::jsonb, lost||'{"count":${goal}}'::jsonb,
   lost||jsonb_build_object('catches',catches)
 ] loop
   begin
     perform pg_temp.baba_dark_finish(who,1,target,pid,bad);
     raise exception 'bad payload succeeded %',bad using errcode='XX000';
   exception when sqlstate 'P0001' then if sqlerrm<>'INVALID_DARK_RESULT' then raise; end if;
   end;
 end loop;
 if exists(select from pg_temp.baba_rpg_receipts) or
    not exists(select from pg_temp.baba_rpg_profiles where state=initial and revision=1) then
   raise exception 'rejected operation leaked';
 end if;
 target:=jsonb_set(target,'{crew,heroA,bag}',
    '{"moonScale":1,"eclipseRing":1,"predatorNecklace":1,"fullMoonJig":1}'::jsonb);
 result:=pg_temp.baba_dark_finish(who,1,target,pid,won);
 target:=target#-array['trips',pid::text];
 if result is distinct from won or
    pg_temp.baba_dark_finish(who,1,initial,pid,quit) is distinct from won or
    (select count(*) from pg_temp.baba_landed_fish where id=pid)<>${goal} or
    (select count(distinct species) from pg_temp.discoveries where location='darkSea')<>${goal} or
    not exists(select from pg_temp.baba_game_plays_v3 where id=pid and species=names[1] and score=390
               and length_cm=29 and weight_kg=1 and dark_catches=catches) or
    not exists(select from pg_temp.baba_rpg_profiles where state=target and revision=2) then
   raise exception 'v${version} win settlement, idempotence or journal failed';
 end if;
 result:=pg_temp.baba_dark_finish(who,2,'{"bad":"must be ignored"}',lost_id,lost);
 target:=target#-array['trips',lost_id::text];
 if result is distinct from lost or
    pg_temp.baba_dark_finish(who,2,initial,lost_id,won) is distinct from lost or
    not exists(select from pg_temp.baba_rpg_profiles where state=target and revision=3) then
   raise exception 'v${version} near-miss leaked';
 end if;
 result:=pg_temp.baba_dark_finish(who,3,initial,quit_id,quit);
 target:=target#-array['trips',quit_id::text];
 if result is distinct from quit or
    not exists(select from pg_temp.baba_rpg_profiles where state=target and revision=4) or
    (select count(*) from pg_temp.baba_rpg_receipts where action='darkFinish')<>3 or
    (select count(distinct item_id) from pg_temp.baba_rpg_treasure_news)<>3 or
    exists(select from pg_temp.baba_rpg_treasure_news where item_id='moonScale') or
    (select count(*) from pg_temp.baba_game_plays_v3 where member_id=who)<>3 or
    (select count(*) from pg_temp.baba_landed_fish where member_id=who)<>${goal} or
    exists(select from pg_temp.baba_game_plays_v3 where id in (lost_id,quit_id)
           and (caught_at is not null or dark_catches is not null)) then
   raise exception 'early abandonment leaked or quota/receipts changed';
 end if;
end $test$;`;
const test = `${setup}
savepoint legacy_trip;
${cases(1,5)}
rollback to savepoint legacy_trip;
${cases(2,6)}
select 'ok' as status,
 (select count(*) from pg_temp.baba_catalog where location='darkSea') as species,
 (select count(*) from pg_temp.baba_game_plays_v3 where location='darkSea') as plays,
 (select count(*) from pg_temp.baba_landed_fish where location='darkSea') as total_awarded,
 (select count(*) from pg_temp.baba_rpg_receipts) as receipts,
 (select count(*) from pg_temp.baba_rpg_treasure_news) as announcements,
 (select count(*) from pg_temp.baba_landed_fish where location='blackRoad') as old_point;
rollback;`;
if (/\b(?:public|auth|net|storage)\.|\b(?:grant|revoke|commit)\b|DARK_NAMES/i.test(test)) throw Error("fixture should only use pg_temp");
process.stdout.write(test+'\n');
