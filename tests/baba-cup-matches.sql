-- No joins, ticket charges, real accounts or match settlement. Only our
-- UUID fixtures are inspected, even when other matches are in progress.
begin;
set local role service_role;
do $test$
declare
 ts bigint := floor(extract(epoch from clock_timestamp())*1000);
 rooms uuid[] := array(select gen_random_uuid() from generate_series(1,8));
 tag text := 't'||left(gen_random_uuid()::text,8);
 viewer text := gen_random_uuid()::text;
 data jsonb;
 room jsonb;
 player jsonb;
 i integer;
 expected text;
begin
 assert not has_function_privilege('anon','public.baba_cup_matches(text)','execute');
 assert not has_function_privilege('authenticated','public.baba_cup_matches(text)','execute');
 assert has_function_privilege('service_role','public.baba_cup_matches(text)','execute');

 -- 1 waiting, 2 countdown, 3 playing, 4 settling, 5 paid, 6 expired,
 -- 7 waiting with only stale players, 8 completely empty.
 insert into baba_raid.contests(id,kind,created_ms,start_ms,end_ms,close_ms,paid) values
  (rooms[1],'bingo',ts-50000,null,null,null,false),
  (rooms[2],'count',ts-1000,ts+5000,ts+125000,ts+134000,false),
  (rooms[3],'bingo',ts-66000,ts-60000,ts+540000,ts+549000,false),
  (rooms[4],'count',ts-127000,ts-121000,ts-1000,ts+8000,false),
  (rooms[5],'count',ts-127000,ts-121000,ts-1000,ts+8000,true),
  (rooms[6],'bingo',ts-660000,ts-654000,ts-54000,ts-45000,false),
  (rooms[7],'count',ts-60000,null,null,null,false),
  (rooms[8],'bingo',ts-2000,null,null,null,false);

 insert into baba_raid.contest_players(room_id,member_id,seat,nickname,hero,profile_rev,
   seen_ms,forfeited,tick,kit,score,checkpoint)
 select rooms[n],case when n=3 and s=2 then viewer else gen_random_uuid()::text end,
   s,tag||n||s,'nami',1,
   ts-case when n in (3,7) or (n=1 and s=2) then 75000 else 1500 end,
   n in (1,3) and s=3,case when n=4 and s=1 then 2400 else 0 end,
   '{"rod":"private-kit"}','{"count":11,"coins":700,"marked":["private-catch"]}',
   '{"secret":"private-checkpoint"}'
 from generate_series(1,7) as r(n) cross join generate_series(0,3) as seats(s);

 data := public.baba_cup_matches(viewer);
 assert jsonb_typeof(data->'now')='number' and jsonb_typeof(data->'rooms')='array';
 assert data - array['now','rooms']='{}'::jsonb,'unlisted response fields';
 assert not exists(select 1 from jsonb_array_elements(data->'rooms') as t(r)
                   where jsonb_array_length(r->'players')=0),'empty room visible';
 for i in 1..7 loop
  select r into room from jsonb_array_elements(data->'rooms') as t(r)
   where r->'players' @> jsonb_build_array(jsonb_build_object('name',tag||i||'0'));
  if i>=5 then
   assert room is null,'paid, closed or fully stale room visible';
   continue;
  end if;
  expected := (array['waiting','starting','playing','settling'])[i];
  assert room->>'state'=expected,'wrong room status or missing room';
  assert room->>'mode'=(array['bingo','count','bingo','count'])[i];
  assert room - array['id','title','locked','hostSeat','mode','state','start','end','players']='{}'::jsonb,'private match fields';
  assert (room->>'id')::uuid=rooms[i] and position('private-' in room::text)=0,'private match values';
  assert jsonb_array_length(room->'players')=case when i=1 then 2 else 4 end,
    'waiting filters must not remove players after countdown';
  if i=1 then
   assert not exists(select 1 from jsonb_array_elements(room->'players') as t(p)
                     where (p->>'seat')::int in (2,3)),'stale or forfeited waiting seat';
  end if;
  for player in select value from jsonb_array_elements(room->'players') loop
   assert player - array['name','seat','mine','state']='{}'::jsonb,'private player fields';
   assert player->>'name'=tag||i||(player->>'seat'),'nickname or seat mismatch';
   assert (player->>'mine')::boolean=(i=3 and player->>'seat'='2'),'wrong current player';
   assert player->>'state'=case when i=3 and player->>'seat'='3' then 'forfeit'
     when i=4 and player->>'seat'='1' then 'submitted' else expected end,'wrong player state';
  end loop;
 end loop;
 assert position(viewer in data::text)=0,'private member ID';
 assert not exists(select 1 from baba_raid.contest_players where room_id=any(rooms) and seen_ms>=ts),
   'reading the list must not refresh presence';
end
$test$;
rollback;
