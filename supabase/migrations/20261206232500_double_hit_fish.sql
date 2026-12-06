alter table public.baba_game_plays_v3 add column second_fish jsonb;

create view public.baba_landed_fish with (security_invoker=true) as
 select id,member_id,nickname,location,species,weight_kg,length_cm,caught_at
 from public.baba_game_plays_v3 where caught_at is not null
 union all
 select id,member_id,nickname,location,second_fish->>'name',
        (second_fish->>'kg')::numeric,(second_fish->>'cm')::integer,caught_at
 from public.baba_game_plays_v3 where second_fish is not null and caught_at is not null;

revoke all on public.baba_landed_fish from public, anon, authenticated;
grant select on public.baba_landed_fish to service_role;

CREATE OR REPLACE FUNCTION public.baba_rpg_commit(m text, n text, rev bigint, body jsonb, op text, id uuid, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare prev jsonb; actual bigint; base jsonb='{}'; f jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(m,311));
 select result into prev from baba_rpg_receipts where member_id=m and action=op and request_id=id;
 if found then return prev; end if;
 select revision into actual from baba_rpg_profiles where member_id=m;
 if coalesce(actual,0)<>rev then raise exception 'RPG_CONFLICT'; end if;
 if op='start' then
  f=payload->'catch';
  base=baba_rpg_start_with_quota(id,m,n,f->>'loc',f->>'name',(f->>'kg')::numeric,(f->>'cm')::integer,(f->>'score')::integer,coalesce((f->>'bungman')::boolean,false));
  if f->'secondFish' is not null then
   update baba_game_plays_v3 set second_fish=f->'secondFish' where baba_game_plays_v3.id=baba_rpg_commit.id and member_id=m;
  end if;
  base=base||(payload-'remaining');
 elsif op='saveCatch' then
  base=payload;
  if not baba_v3_land(m,id) then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;
 end if;
 insert into baba_rpg_profiles values(m,rev+1,body) on conflict(member_id) do update set revision=excluded.revision,state=excluded.state;
 insert into baba_rpg_receipts values(m,op,id,base);
 return base;
end;$function$;

CREATE OR REPLACE FUNCTION public.baba_v3_rank(p_member text, p_month date, p_species text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with monthly as (
    select id,member_id,nickname,species,weight_kg,length_cm,(weight_kg*100+10*length_cm) as score,caught_at from baba_landed_fish
    where caught_at>=greatest(p_month::timestamp at time zone 'Asia/Seoul',
             coalesce((select since from public.baba_rank_seasons where month_start=p_month),'-infinity'::timestamptz)) and
          caught_at<(p_month+interval '1 month') at time zone 'Asia/Seoul'
  ), overall as (
    select distinct on(member_id) * from monthly order by member_id,score desc,caught_at,id
  ), overall_ranked as (
    select o.*, row_number() over (order by score desc,caught_at,id) as place from overall o
  ), best as (
    select distinct on(member_id) * from monthly where species=p_species
    order by member_id,weight_kg desc,length_cm desc,caught_at,id
  ), top_ten as (select * from overall_ranked order by place limit 10),
     fish_ten as (select * from best order by weight_kg desc,length_cm desc,caught_at,id limit 10),
     personal as (select * from monthly where member_id=p_member order by score desc,caught_at,id limit 20)
  select jsonb_build_object(
    'top',coalesce((select jsonb_agg((to_jsonb(t)-'member_id'-'id'-'place'||jsonb_build_object('badges',array(select m.location from baba_masters m where m.member_id=t.member_id))) order by place) from top_ten t),'[]'),
    'myOverall',(select jsonb_build_object('rank',place,'species',species,'weight_kg',weight_kg,'length_cm',length_cm)
                 from overall_ranked where member_id=p_member),
    'speciesTop',coalesce((select jsonb_agg((to_jsonb(t)-'member_id'-'id'||jsonb_build_object('badges',array(select m.location from baba_masters m where m.member_id=t.member_id))) order by weight_kg desc,length_cm desc,caught_at,id) from fish_ten t),'[]'),
    'mine',coalesce((select jsonb_agg(to_jsonb(t)-'member_id'-'id' order by score desc,caught_at,id) from personal t),'[]'));
$function$;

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
   select *, (array[10000,5000,3000,2000,1000])[place] as payout from winners order by member_id
  loop
   receipt:=gen_random_uuid();
   insert into baba_rpg_member_names(member_id,nickname) values(winner.member_id,winner.nickname) on conflict(member_id) do nothing;
   perform baba_rpg_member_grant('monthly-rank',receipt,winner.member_id,today_kst,0,winner.payout);
   insert into baba_rank_prizes(month_start,place,member_id,coins,request_id)
   values(contest,winner.place,winner.member_id,winner.payout,receipt);
  end loop;
 end loop;
end $function$;

CREATE OR REPLACE FUNCTION public.baba_journal(p_member text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
with discoveries as (
  select distinct location,species from baba_landed_fish where member_id=p_member and caught_at is not null
), master_members as (
  select member_id,array_agg(location order by location) badges from baba_masters group by member_id
), roster as (
  select m.badges,n.nickname from master_members m cross join lateral
  (select nickname from baba_landed_fish p where p.member_id=m.member_id and caught_at is not null order by caught_at desc,id limit 1) n
)
select jsonb_build_object('caught',coalesce((select jsonb_agg(to_jsonb(d)) from discoveries d),'[]'),
 'badges',coalesce((select to_jsonb(badges) from master_members where member_id=p_member),'[]'),
 'roster',coalesce((select jsonb_agg(to_jsonb(r) order by nickname) from roster r),'[]'));
$function$;
