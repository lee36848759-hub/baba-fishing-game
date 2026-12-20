-- Disposable fixtures: the inner block always rolls back without taking
-- tickets, paying a player, or changing the real leaderboard.
do $cup_test$
declare
 a text:='monthly-cup-a-'||gen_random_uuid()::text;
 b text:='monthly-cup-b-'||gen_random_uuid()::text;
 x text:='monthly-cup-x-'||gen_random_uuid()::text;
 y text:='monthly-cup-y-'||gen_random_uuid()::text;
 mon date:=date_trunc('month',statement_timestamp() at time zone 'Asia/Seoul')::date;
 previous date:=(mon-interval '1 month')::date;
 start_at bigint:=floor(extract(epoch from statement_timestamp())*1000)::bigint-120000;
 rid uuid;
 board jsonb;
 k text;
begin
 if has_table_privilege('anon','baba_raid.cup_month_records','select')
    or has_function_privilege('authenticated','baba_raid.cup_month_winners(date,text)','execute')
    or has_function_privilege('anon','public.baba_cup_rankings(text)','execute') then
  raise exception 'Cup rankings grants';
 end if;
 set local role service_role;
 insert into baba_raid.cup_month_records(month_start,kind,member_id,nickname,best,achieved_ms,seat)
 values (previous,'count',a,'A',50,start_at,0),(previous,'bingo',a,'A',1,start_at,0);
 if public.baba_cup_rankings(a)#>'{count,mine}' is distinct from 'null'::jsonb then
  raise exception 'Stale Cup score appeared in current month';
 end if;
 insert into baba_raid.cup_records(kind,member_id,nickname,best,achieved_ms,seat)
 values ('count',a,'A',50,start_at,0),('bingo',a,'A',1,start_at,0);
 foreach k in array array['count','bingo'] loop
  insert into baba_raid.contests(kind,created_ms,start_ms,end_ms,close_ms)
  values(k,start_at-7000,start_at,start_at+120000,start_at+123000) returning id into rid;
  insert into baba_raid.contest_players(room_id,member_id,seat,nickname,hero,profile_rev,seen_ms,played,forfeited,tick,score)
  select rid,p,s,nick,'nami',1,start_at,true,s=2,2400,
   jsonb_build_object('rank',s+1,'count',case when s=3 then 0 else 9 end,'lines',case when s=3 then 1 else 3 end,
    'lastCatch',2000-s,'completedAt',2100)
  from (values (0,a,'A'),(1,b,'B'),(2,x,'X'),(3,y,'Y')) v(s,p,nick);
  if public.baba_cup_rankings(a)#>array[k,'mine'] is distinct from 'null'::jsonb then
   raise exception 'Premature Cup result';
  end if;
  update baba_raid.contests set paid=true where id=rid;
  update baba_raid.contests set paid=true where id=rid;
 end loop;
 board:=public.baba_cup_rankings(a);
 if (board#>>'{count,mine,count}')::int is distinct from 9
    or (board#>>'{bingo,mine,ticks}')::int is distinct from 2100
    or (select count(*) from baba_raid.cup_month_records where month_start=mon and member_id in(a,b,x,y))<>4
    or (select metric from baba_raid.cup_month_winners(previous,'count') where member_id=a) is distinct from 50::bigint
    or (select array_agg(member_id order by place) from baba_raid.cup_month_winners(mon,'count') where member_id in(a,b)) is distinct from array[b,a]
    or (select array_agg(member_id order by place) from baba_raid.cup_month_winners(mon,'bingo') where member_id in(a,b)) is distinct from array[a,b] then
  raise exception 'Incorrect Cup month, eligibility or tie ordering';
 end if;
 raise sqlstate 'ZX097' using message='Discard monthly Cup fixtures';
exception when sqlstate 'ZX097' then null;
end
$cup_test$;

-- Roll back the isolated fixture on success, even when run as part of a migration.
do $test_dark_month$
declare
  tag text := 'dark-month-test-'||gen_random_uuid()::text||'-';
  test_month date := date '2099-04-01';
  starts timestamptz := test_month::timestamp at time zone 'Asia/Seoul';
  ends timestamptz := (test_month+interval '1 month') at time zone 'Asia/Seoul';
  launched timestamptz := timestamptz '2026-12-17 05:02:14+00';
  now_kst timestamptz := statement_timestamp();
  species_name text := (select min(species) from public.baba_catalog where location='darkSea');
  page jsonb;
begin
  if has_function_privilege('anon','baba_raid.dark_month_winners(date,text)','execute')
     or has_function_privilege('authenticated','public.baba_journal_with_dark_times(text)','execute') then
    raise exception 'Dark Sea rankings exposed outside server role';
  end if;
  set local role service_role;
  if exists(select from baba_raid.dark_month_winners(test_month,'six'))
     or exists(select from baba_raid.dark_month_winners(test_month,'count')) then
    raise exception 'Dark Sea test month occupied';
  end if;
  insert into public.baba_game_plays_v3
    (id,member_id,nickname,location,species,weight_kg,length_cm,score,started_at,caught_at,dark_catches,dark_six_ticks)
  select gen_random_uuid(),tag||who,'test','darkSea',species_name,1.00,12,220,
         finished-interval '120 seconds',finished,
         (select jsonb_agg(jsonb_build_object('name',species_name,'kg',1.00,'cm',12,'score',220,'price',10))
            from generate_series(1,fish)),ticks
  from (values
    ('a',starts-interval '1 microsecond',20,1),
    ('a',starts,7,400),
    ('a',starts+interval '3 seconds',9,550),
    ('b',starts+interval '1 second',9,400),
    ('c',ends-interval '1 microsecond',6,350),
    ('d',ends,20,1),
    ('e',launched-interval '1 microsecond',11,500),
    ('e',launched,7,600),
    ('f',now_kst,8,900),
    ('f',ends,20,1)
  ) v(who,finished,fish,ticks);

  if (select array_agg(right(member_id,1)||metric order by place)
      from baba_raid.dark_month_winners(test_month,'six')) is distinct from array['c350','a400','b400']
     or (select array_agg(right(member_id,1)||metric order by place)
      from baba_raid.dark_month_winners(test_month,'count')) is distinct from array['b9','a9','c6']
     or (select metric from baba_raid.dark_month_winners(date '2026-12-01','count')
       where member_id=tag||'e') is distinct from 7::bigint then
    raise exception 'Dark Sea monthly boundaries, best per player, eligibility or ties';
  end if;

  page := public.baba_journal_with_dark_times(tag||'f');
  if page->>'darkMonth' is distinct from to_char(now_kst at time zone 'Asia/Seoul','YYYY-MM')
     or page#>>'{darkSix,mine,ticks}' is distinct from '900'
     or (now_kst>=launched and page#>>'{darkCount,mine,count}' is distinct from '8')
     or jsonb_typeof(page->'caught') is distinct from 'array'
     or jsonb_typeof(page->'badges') is distinct from 'array' then
    raise exception 'Dark Sea journal does not reflect only the current KST month';
  end if;
  raise sqlstate 'ZX397' using message='Discard Dark Sea monthly test fixtures';
exception when sqlstate 'ZX397' then null;
end
$test_dark_month$;

-- Isolated quota and profile fixtures. Success always rolls the test back.
do $test_kuwa_month$
declare
  player text := 'kuwa-month-test-'||gen_random_uuid()::text;
  run_id uuid := gen_random_uuid();
  finish_id uuid := gen_random_uuid();
  retry_id uuid := gen_random_uuid();
  seed uuid := gen_random_uuid();
  profile jsonb := '{"xpCurveVersion":5,"active":"tester","crew":{"tester":{"xp":32901,"bag":{"kuwaFruit":2}}},"trips":{},"stamina":18}';
  prepared jsonb;
  updated jsonb;
  win jsonb := '{"crafted":"kuwaFruit"}';
  miss jsonb := '{"crafted":"flock"}';
  saved jsonb;
  board jsonb;
  contest date := date '2099-05-01';
  begins timestamptz := contest::timestamp at time zone 'Asia/Seoul';
begin
  if has_function_privilege('anon','public.baba_mini_rank(text,text)','execute')
    or has_function_privilege('authenticated','public.baba_kuwa_finish(text,text,bigint,jsonb,uuid,jsonb,uuid,integer)','execute')
    or has_table_privilege('authenticated','baba_raid.kuwa_successes','insert') then
    raise exception 'Kuwa score access must be server only';
  end if;
  set local role service_role;
  prepared:=jsonb_set(profile,'{crew,tester,kuwaRun}',jsonb_build_object(
    'id',run_id,'seed',seed,'at',floor(extract(epoch from clock_timestamp())*1000)-8000));
  updated:=jsonb_set(profile,'{crew,tester,bag,kuwaFruit}','7');
  perform public.baba_kuwa_start(player,'test',0,prepared,run_id,jsonb_build_object('crafted',seed));
  reset role;
  update baba_raid.kuwa_attempts a set charged_at=a.charged_at-interval '8 seconds'
    where a.member_id=player and a.request_id=run_id;
  set local role service_role;
  begin
    perform public.baba_kuwa_finish(player,'test',1,updated,finish_id,win,run_id,1199);
    raise exception 'Impossible fifth shot accepted';
  exception when raise_exception then
    if sqlerrm<>'INVALID_OR_EXPIRED_PLAY' then raise; end if;
  end;
  begin
    perform public.baba_kuwa_finish(player,'test',1,profile,finish_id,win,run_id,7678);
    raise exception 'Wrong fruit award accepted';
  exception when raise_exception then
    if sqlerrm<>'INVALID_OR_EXPIRED_PLAY' then raise; end if;
  end;
  saved:=public.baba_kuwa_finish(player,'test',1,updated,finish_id,win,run_id,7678);
  board:=public.baba_mini_rank(player,'kuwa');
  if saved is distinct from win or saved is distinct from
       public.baba_kuwa_finish(player,'test',1,updated,finish_id,win,run_id,7678)
     or board->>'best' is distinct from '7678' or board->>'rank' is null
     or not exists(select from public.baba_rpg_profiles p where p.member_id=player
       and p.revision=2 and p.state=updated) then
    raise exception 'Kuwa award, monthly score or duplicate receipt failed';
  end if;
  begin
    perform public.baba_kuwa_finish(player,'test',2,updated,retry_id,win,run_id,2000);
    raise exception 'Consumed run accepted';
  exception when raise_exception then
    if sqlerrm<>'INVALID_OR_EXPIRED_PLAY' then raise; end if;
  end;
  run_id:=gen_random_uuid();
  seed:=gen_random_uuid();
  prepared:=jsonb_set(updated,'{crew,tester,kuwaRun}',jsonb_build_object(
    'id',run_id,'seed',seed,'at',floor(extract(epoch from clock_timestamp())*1000)));
  perform public.baba_kuwa_start(player,'test',2,prepared,run_id,jsonb_build_object('crafted',seed));
  perform public.baba_kuwa_finish(player,'test',3,updated,retry_id,miss,run_id,null);
  if (select count(*) from baba_raid.kuwa_successes where member_id=player)<>1
     or (select count(*) from baba_raid.kuwa_attempts where member_id=player)<>2
     or not exists(select from public.baba_rpg_profiles p where p.member_id=player
          and p.revision=4 and p.state=updated) then
    raise exception 'Kuwa failure changed fruit, rank or tickets';
  end if;

  if exists(select from baba_raid.kuwa_month_winners(contest)) then
    raise exception 'Kuwa test month occupied';
  end if;
  with raw as (
    select player||suffix as account,gen_random_uuid() as request_id,ms,begins+delta as stamp
    from (values ('a',1200,interval '-1 microsecond'), ('a',2010,interval '0 seconds'),
                 ('a',3010,interval '2 seconds'), ('b',2010,interval '1 second'),
                 ('c',1999,interval '2 seconds'), ('d',1200,interval '31 days')) v(suffix,ms,delta)
  ), charged as (
    insert into baba_raid.kuwa_attempts(member_id,request_id,charged_at)
    select account,request_id,stamp-interval '5 seconds' from raw returning member_id,request_id
  )
  insert into baba_raid.kuwa_successes(member_id,run_id,finish_id,nickname,shot_ms,finished_at)
  select r.account,r.request_id,gen_random_uuid(),'test',r.ms,r.stamp
  from raw r join charged c on c.member_id=r.account and c.request_id=r.request_id;
  if (select array_agg(right(member_id,1)||metric order by place)
    from baba_raid.kuwa_month_winners(contest)) is distinct from array['c1999','a2010','b2010'] then
    raise exception 'Kuwa month boundaries, personal best or ties incorrect';
  end if;
  raise sqlstate 'ZX396' using message='Discard Kuwa monthly test fixtures';
exception when sqlstate 'ZX396' then null;
end
$test_kuwa_month$;

-- One isolated season. Run a private copy of the installed closer twice,
-- overriding *only* the date range. Discard the entire fixture on success.
do $test_payouts$
declare
 prefix text:='prize-test-'||gen_random_uuid()::text||'-';
 season date:=date '2098-05-01';
 stamp timestamptz:=season::timestamp at time zone 'Asia/Seoul';
 f text:=pg_get_functiondef('public.baba_settle_monthly_rank()'::regprocedure);
 guard text:='if first_open>=current_month then return; end if;';
 target text:='baba_settle_monthly_rank()';
 species_name text:=(select min(species) from public.baba_catalog where location='darkSea');
 ocean_name text:=(select min(species) from public.baba_catalog where location='oceanLight');
 main_prizes integer[]:=array[3000000,1500000,1000000,500000,500000];
 prizes integer[]:=array[1000000,500000,300000,100000,50000];
 r record; i integer; which text; earned bigint;
begin
 if exists(select from public.baba_game_plays_v3 where caught_at>=stamp and caught_at<stamp+interval '32 days')
  or exists(select from public.baba_rank_closings where month_start=season)
  or exists(select from baba_raid.cup_month_records where month_start=season)
  or exists(select from baba_raid.kuwa_month_winners(season))
  or cardinality(string_to_array(f,guard))<>2 or strpos(f,'public.'||target)=0 then
   raise exception 'Unexpected closer or occupied fixture season';
 end if;
 -- No writes to the real closer, and no processing of any real season.
 f:=replace(f,'public.'||target,'pg_temp.test_prize_closing()');
 f:=replace(f,guard,'first_open:=date ''2098-05-01'';current_month:=date ''2098-06-01''; '
   ||'if exists(select from public.baba_rank_closings where month_start=first_open) then return; end if;');
 execute f;
 for i in 1..6 loop
  insert into public.baba_game_plays_v3(id,member_id,nickname,location,species,weight_kg,length_cm,score,
   started_at,caught_at,dark_catches,dark_six_ticks)
   values(gen_random_uuid(),prefix||i,'test','darkSea',species_name,1,12,220,
    stamp-interval '120 seconds',stamp,
    (select jsonb_agg(jsonb_build_object('name',species_name,'kg',1,'cm',12,'score',220,'price',10))
      from generate_series(1,12-i)),350+i);
  insert into public.baba_game_plays_v3(id,member_id,nickname,location,species,weight_kg,length_cm,score,
   started_at,caught_at,ocean_catches,ocean_kg)
   values(gen_random_uuid(),prefix||i,'test','oceanLight',ocean_name,101-i,300,(101-i)*100+3000,
    stamp-interval '90 seconds',stamp,
    (select jsonb_agg(jsonb_build_object('name',ocean_name,'kg',101-i,'cm',300,'score',(101-i)*100+3000,'price',10,'champion',true))
      from generate_series(1,5)),(101-i)*5);
  insert into baba_raid.cup_month_records(month_start,kind,member_id,nickname,best,achieved_ms,seat)
   values(season,'bingo',prefix||i,'test',900+i,10000,0),(season,'count',prefix||i,'test',11-i,10000,1);
  with a as (
   insert into baba_raid.kuwa_attempts(member_id,request_id,charged_at)
    values(prefix||i,gen_random_uuid(),stamp-interval '5 seconds') returning *
  ) insert into baba_raid.kuwa_successes(member_id,run_id,finish_id,nickname,shot_ms,finished_at)
    select a.member_id,a.request_id,gen_random_uuid(),'test',2000+i,stamp from a;
 end loop;
 perform pg_temp.test_prize_closing();
 perform pg_temp.test_prize_closing();
 if (select count(*) from baba_raid.mini_prizes where month_start=season)<>25
    or (select count(*) from baba_raid.ocean_prizes where month_start=season)<>5
    or (select count(*) from public.baba_rank_prizes where month_start=season)<>5 then
  raise exception 'Incomplete monthly payout';
 end if;
 for i in 1..5 loop
  if (select coins from public.baba_rank_prizes where month_start=season and place=i and member_id=prefix||i)
     is distinct from main_prizes[i] or (select coins from baba_raid.ocean_prizes
        where month_start=season and place=i and member_id=prefix||i) is distinct from prizes[i]
     or (select count(*) from baba_raid.mini_prizes where month_start=season and place=i
          and member_id=prefix||i and coins=prizes[i])<>5 then
    raise exception 'Incorrect place or award %',i;
  end if;
  select (state->>'pendingCoins')::bigint into earned from public.baba_rpg_profiles where member_id=prefix||i;
  if earned is distinct from main_prizes[i]+6*prizes[i] then raise exception 'Incorrect combined grant %',i; end if;
 end loop;
 if exists(select from public.baba_rpg_member_grants where member_id=prefix||6) then
  raise exception 'Sixth place paid';
 end if;
 raise sqlstate 'ZX333' using message='Discard isolated season';
exception when sqlstate 'ZX333' then null;
end
$test_payouts$;
