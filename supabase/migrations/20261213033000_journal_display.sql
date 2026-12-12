-- Only return the species and fishing point for each discovery. Keep the audit log private.
create or replace function public.baba_journal(p_member text)
returns jsonb
language sql stable security invoker
set search_path=public,pg_temp
as $function$
with discoveries as (
  select distinct location,species
  from public.baba_fish_discoveries where member_id=p_member
), first_catches as (
  select f.member_id,f.location,f.species,min(f.caught_at) as first_at
  from public.baba_fish_discoveries f
  join public.baba_catalog c using(location,species)
  group by f.member_id,f.location,f.species
), required as (
  select location,count(*) as species_count from public.baba_catalog group by location
), completions as (
  select f.member_id,f.location,max(f.first_at) as completed_at
  from first_catches f join required r using(location)
  group by f.member_id,f.location,r.species_count
  having count(*)=r.species_count
), ranked as (
  select member_id,location,
    row_number() over(partition by location order by completed_at,member_id collate "C") as place
  from completions
), members as (
  select member_id,array_agg(location order by location) as badges,
    jsonb_object_agg(location,place) filter(where place<=10) as ranks
  from ranked group by member_id
), roster as (
  select coalesce(n.nickname,registered_name.nickname,'회원') as nickname,m.badges,m.ranks
  from members m
  left join lateral (
    select nickname from public.baba_game_plays_v3 f
    where f.member_id=m.member_id and f.caught_at is not null
    order by f.caught_at desc,f.id limit 1
  ) n on true
  left join public.baba_rpg_member_names registered_name on registered_name.member_id=m.member_id
  where m.ranks is not null
), totals as (
  select location,count(*) as total from ranked group by location
)
select jsonb_build_object(
  'caught',coalesce((select jsonb_agg(
    jsonb_build_object('location',d.location,'species',d.species)
    order by d.location,d.species
  ) from discoveries d),'[]'::jsonb),
  'badges',coalesce((select to_jsonb(badges) from members where member_id=p_member),'[]'::jsonb),
  'roster',coalesce((select jsonb_agg(to_jsonb(r) order by r.nickname) from roster r),'[]'::jsonb),
  'totals',coalesce((select jsonb_object_agg(location,total) from totals),'{}'::jsonb),
  'myRanks',coalesce((select jsonb_object_agg(location,place) from ranked where member_id=p_member),'{}'::jsonb)
);
$function$;
revoke all on function public.baba_journal(text) from public,anon,authenticated;
grant execute on function public.baba_journal(text) to service_role;
