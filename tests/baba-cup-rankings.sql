-- Exercise the final paid transition without matching, charging, or crediting any account.
begin;
set local role service_role;
do $test$
declare
 ids text[] := array(select gen_random_uuid()::text from generate_series(1,16));
 rid uuid;
 start_at bigint;
 finish_tick integer;
 data jsonb;
 other jsonb;
 i integer;
begin
 assert not has_function_privilege('anon','public.baba_cup_rankings(text)','execute');
 assert not has_function_privilege('authenticated','public.baba_cup_rankings(text)','execute');
 assert not has_table_privilege('anon','baba_raid.cup_records','select');
 assert not has_table_privilege('authenticated','baba_raid.cup_records','insert');

 -- Player 1 improves, then posts a slower time. Player 2's equal time was
 -- achieved earlier, even though that room was settled last.
 for i in 1..4 loop
  start_at := 1700000000000 + (case when i=4 then 0 else i end)*1000000;
  finish_tick := (array[3200,3001,3500,3001])[i];
  insert into baba_raid.contests(kind,created_ms,start_ms,end_ms,close_ms)
   values ('bingo',start_at-6000,start_at,start_at+50*finish_tick,start_at+50*finish_tick+3000)
   returning id into rid;
  insert into baba_raid.contest_players(room_id,member_id,seat,nickname,hero,profile_rev,seen_ms,played,tick,score)
   select rid,ids[n],s,'cup-'||n,'nami',1,start_at,true,finish_tick+2,
    jsonb_build_object('rank',s+1,'count',18,'lines',case when s=1 then 2 else 3 end,
      'completedAt',case when s=3 then null when s=2 then finish_tick+1 else finish_tick end,
      'lastCatch',case when s=2 then finish_tick+1 else finish_tick end,'winner',s=0)
   from (values (0,case when i=4 then 2 else 1 end),(1,13),(2,14),(3,15)) as seats(s,n);
  if i=1 then
   assert public.baba_cup_rankings(ids[1])#>'{bingo,mine}'='null'::jsonb,'provisional score';
  end if;
  update baba_raid.contests set paid=true where id=rid;
  delete from baba_raid.contests where id=rid;
 end loop;
 data := public.baba_cup_rankings(ids[1]);
 other := public.baba_cup_rankings(ids[2]);
 assert (data#>>'{bingo,mine,ticks}')::int=3001,'shortest time survives cleanup';
 assert (other#>>'{bingo,mine,rank}')::int < (data#>>'{bingo,mine,rank}')::int,'first finish wins tie';
 assert data#>'{count,mine}'='null'::jsonb,'bingo is not counted as a timed catch record';
 assert (select count(*) from baba_raid.cup_records where member_id=any(ids))=2,'duplicate, incomplete or late bingo';

 -- Three independent four-player rooms plus repeat attempts. Include
 -- non-winners, but no record for a zero score, a forfeit, or an idle seat.
 for i in 1..5 loop
  start_at := 1700010000000 + i*200000;
  insert into baba_raid.contests(kind,created_ms,start_ms,end_ms,close_ms)
   values ('count',start_at-6000,start_at,start_at+120000,start_at+123000) returning id into rid;
  insert into baba_raid.contest_players(room_id,member_id,seat,nickname,hero,profile_rev,seen_ms,played,forfeited,tick,score)
   select rid,ids[n],s,'cup-'||n,'nami',1,start_at,n<>15,n=14,2400,
    jsonb_build_object('rank',s+1,'count',case when n=13 then 0 when i=4 then 14
      when i=5 or n=1 then 10 else 15-n end,
      'lastCatch',case when n=13 then 0 else 1800+s end,'winner',s=0)
   from generate_series(0,3) as seats(s)
   cross join lateral (select case when i<=3 then 4*(i-1)+s+1 when s=0 then 1 else 12+s end as n) as players;
  update baba_raid.contests set paid=true where id=rid;
  update baba_raid.contests set paid=true where id=rid;
  delete from baba_raid.contests where id=rid;
 end loop;
 data := public.baba_cup_rankings(ids[1]);
 assert (data#>>'{count,mine,count}')::int=14,'personal best, not a sum or latest run';
 assert (data#>>'{bingo,mine,ticks}')::int=3001,'independent boards';
 assert jsonb_array_length(data#>'{count,top}')=10,'only ten public rows';
 assert (data#>>'{count,top,0,rank}')::int=1 and (data#>>'{count,top,9,rank}')::int=10,'ordered top ten';
 assert (data#>'{count,top,0}') ? 'name' and data::text !~ ids[1],'no member IDs in ranking payload';
 assert (select count(*) from baba_raid.cup_records where kind='count' and member_id=any(ids))=12,'ineligible or duplicate records';
 data := public.baba_cup_rankings(ids[12]);
 assert (data#>>'{count,mine,rank}')::int>10 and (data#>>'{count,mine,count}')::int=3,'personal rank outside top ten';
end
$test$;
rollback;
