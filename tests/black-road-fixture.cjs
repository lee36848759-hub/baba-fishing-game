// Emit the isolated integration test for psql. No live game objects are accessed.
const fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const ddl=read('../supabase/migrations/20261213185530_black_road_three_player_raid.sql');
const tables=ddl.slice(ddl.indexOf('create table'),ddl.indexOf('alter table'))
 .replaceAll('create table baba_raid.', 'create temporary table ').replaceAll('baba_raid.', 'pg_temp.');
const functions=ddl.slice(ddl.indexOf('-- One tick')).replace(/^(grant|revoke).*$/gm,'');
// Only temporary fixtures use the adjustable KST clock.
const hours=read('../supabase/migrations/20261213192000_black_road_raid_test_hours.sql').replace(/^(grant|revoke).*$/gm,'');
const sql=(`begin;
set local time zone 'UTC';
set local test.raid_clock = '2026-12-14 14:00:00+09';
create temporary table mock_profiles(member_id text primary key, state jsonb, revision bigint);
create temporary table mock_names(member_id text primary key,nickname text);
`+tables+functions+'\n'+hours+'\n'+read('black-road-raid.sql')+'\nrollback;')
 .replace(/\b(?:now|clock_timestamp)\(\)/g, "current_setting('test.raid_clock')::timestamptz")
 .replaceAll('public.baba_rpg_profiles','pg_temp.mock_profiles').replaceAll('public.baba_rpg_member_names','pg_temp.mock_names')
 .replaceAll('public.baba_black_raid','pg_temp.raid_call').replaceAll('baba_raid.','pg_temp.');
if(/public\.|create schema|\bbaba_raid\./.test(sql))throw Error('The fixture must only use temporary objects.');
process.stdout.write(sql);
