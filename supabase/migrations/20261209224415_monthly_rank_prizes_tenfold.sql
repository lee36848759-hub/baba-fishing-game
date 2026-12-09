-- Increase monthly overall leaderboard prizes to 100000 / 50000 / 30000 / 20000 / 10000 coins.
-- Keep ranking, monthly closing, duplicate-payment protection and existing function privileges unchanged.
CREATE OR REPLACE FUNCTION public.baba_settle_monthly_rank()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
 today_kst date := (clock_timestamp() at time zone 'Asia/Seoul')::date;
 first_open date;
 current_month date := date_trunc('month',today_kst)::date;
 contest date; winner record; receipt uuid;
begin
 perform pg_advisory_xact_lock(419882,361);
 select coalesce((max(month_start)+interval '1 month')::date,date '2026-12-01') into first_open from baba_rank_closings;
 if first_open>=current_month then return; end if;
 lock table baba_game_plays_v3 in share mode;
 for contest in select generate_series(first_open::timestamp,current_month-interval '1 month',interval '1 month')::date loop
  insert into baba_rank_closings(month_start) values(contest);
  for winner in
   with best as (
    select distinct on(p.member_id) p.member_id,p.nickname,p.id,p.caught_at,p.weight_kg*100+10*p.length_cm as score
    from baba_landed_fish p
    where p.caught_at>=greatest(contest::timestamp at time zone 'Asia/Seoul',
      coalesce((select since from baba_rank_seasons where month_start=contest),'-infinity'::timestamptz))
    and p.caught_at<(contest+interval '1 month') at time zone 'Asia/Seoul'
    order by p.member_id,score desc,p.caught_at,p.id
   ), winners as (
    select *,row_number() over(order by score desc,caught_at,id)::int as place from best order by score desc,caught_at,id limit 5
   )
   select *, (array[100000,50000,30000,20000,10000])[place] as payout from winners order by member_id
  loop
   receipt:=gen_random_uuid();
   insert into baba_rpg_member_names(member_id,nickname) values(winner.member_id,winner.nickname) on conflict(member_id) do nothing;
   perform baba_rpg_member_grant('monthly-rank',receipt,winner.member_id,today_kst,0,winner.payout);
   insert into baba_rank_prizes(month_start,place,member_id,coins,request_id)
   values(contest,winner.place,winner.member_id,winner.payout,receipt);
  end loop;
 end loop;
end $function$;
