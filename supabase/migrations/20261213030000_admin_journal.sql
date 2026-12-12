-- One immutable entry per administrator request. registered holds only
-- discoveries missing on the account. seen_added holds only the selected
-- character's newly discovered species. A retry returns its original counts.
create table public.baba_admin_journal_log (
  admin_id text not null,
  request_id uuid not null,
  member_id text not null,
  hero text not null,
  location text not null,
  requested_species text,
  registered text[] not null,
  seen_added text[] not null,
  registered_at timestamptz not null default clock_timestamp(),
  primary key (admin_id, request_id)
);
create index baba_admin_journal_log_target
  on public.baba_admin_journal_log(member_id,location,registered_at);
alter table public.baba_admin_journal_log enable row level security;
revoke all on public.baba_admin_journal_log from public,anon,authenticated,service_role;
grant select,insert on public.baba_admin_journal_log to service_role;

-- Shared history for the journal, badges and completion order. Corrected
-- entries have no fictional catch measurements, prize, trip or leaderboard
-- score. Physical landings, including lure pairs and crossing bosses, keep
-- their original timestamps in baba_landed_fish.
create view public.baba_fish_discoveries with (security_invoker=true) as
  select member_id,location,species,caught_at,false as admin
  from public.baba_landed_fish
  union all
  select a.member_id,a.location,d.species,a.registered_at,true
  from public.baba_admin_journal_log a
  cross join lateral unnest(a.registered) as d(species);
revoke all on public.baba_fish_discoveries from public,anon,authenticated,service_role;
grant select on public.baba_fish_discoveries to service_role;

create or replace view public.baba_masters with (security_invoker=true) as
  select f.member_id,f.location
  from public.baba_fish_discoveries f
  join public.baba_catalog c using(location,species)
  group by f.member_id,f.location
  having count(distinct f.species) = (
    select count(*) from public.baba_catalog required where required.location=f.location
  );
revoke all on public.baba_masters from public,anon,authenticated;
grant select on public.baba_masters to service_role;

create function public.baba_admin_journal_status(p_target text,p_location text)
returns jsonb
language plpgsql stable security invoker
set search_path=public,pg_temp
as $function$
declare
  summary jsonb;
begin
  if nullif(btrim(p_target),'') is null then raise exception 'INVALID_REQUEST'; end if;
  if not exists(select from public.baba_rpg_profiles where member_id=p_target) then
    raise exception 'MEMBER_NOT_FOUND';
  end if;
  if not exists(select from public.baba_catalog where location=p_location) then
    raise exception 'INVALID_LOCATION';
  end if;
  with point as (
    select c.species,
      bool_or(f.admin is false) as landed,
      bool_or(f.admin is true) as corrected
    from public.baba_catalog c
    left join public.baba_fish_discoveries f
      on f.member_id=p_target and f.location=c.location and f.species=c.species
    where c.location=p_location
    group by c.species
  )
  select jsonb_build_object(
    'caught',coalesce(jsonb_agg(species order by species) filter (where landed or corrected),'[]'::jsonb),
    'real',coalesce(jsonb_agg(species order by species) filter (where landed),'[]'::jsonb),
    'registered',coalesce(jsonb_agg(species order by species) filter (where corrected),'[]'::jsonb),
    'master',bool_and(landed or corrected)
  ) into summary from point;
  return summary;
end;
$function$;
revoke all on function public.baba_admin_journal_status(text,text) from public,anon,authenticated;
grant execute on function public.baba_admin_journal_status(text,text) to service_role;

-- The session-authenticated Edge function checks the admin claim and supplies
-- p_admin. A null species requests the entire point. Never accept a client
-- provided list of species, quantities, levels or previous progress.
create function public.baba_admin_journal_mark(
  p_admin text,p_target text,p_hero text,p_location text,p_species text,p_request uuid
) returns jsonb
language plpgsql security invoker
set search_path=public,pg_temp
as $function$
declare
  prior public.baba_admin_journal_log%rowtype;
  actor jsonb;
  seen jsonb;
  requested text[];
  registered text[];
  additions text[];
  changes jsonb;
begin
  if nullif(btrim(p_admin),'') is null or nullif(btrim(p_target),'') is null
    or p_request is null then raise exception 'INVALID_REQUEST'; end if;
  -- Scope retries to the authorized administrator even if the target changed.
  perform pg_advisory_xact_lock(hashtextextended(p_admin || '/' || p_request::text,312));
  select * into prior from public.baba_admin_journal_log
    where admin_id=p_admin and request_id=p_request;
  if found then
    if (prior.member_id,prior.hero,prior.location,prior.requested_species)
       is distinct from (p_target,p_hero,p_location,p_species) then
      raise exception 'REQUEST_CONFLICT';
    end if;
    return jsonb_build_object('added',cardinality(prior.registered),'seenAdded',cardinality(prior.seen_added));
  end if;

  -- Same account lock and revision as normal fishing, inventory and trading.
  -- The next writer must see both the discovery log and the character patch.
  perform pg_advisory_xact_lock(hashtextextended(p_target,311));
  select state #> array['crew',p_hero] into actor
  from public.baba_rpg_profiles where member_id=p_target for update;
  if not found then raise exception 'MEMBER_NOT_FOUND'; end if;
  if p_hero is null or p_hero not in ('luffy','zoro','sanji','nami','robin','usopp','chopper')
    or jsonb_typeof(actor) is distinct from 'object' or actor->>'hero' is distinct from p_hero then
    raise exception 'CHARACTER_NOT_FOUND';
  end if;
  seen=coalesce(actor->'seen','{}'::jsonb);
  if jsonb_typeof(seen)<>'object' then raise exception 'INVALID_REQUEST'; end if;
  select array_agg(distinct species order by species) into requested
    from public.baba_catalog where location=p_location;
  if requested is null then raise exception 'INVALID_LOCATION'; end if;
  if p_species is not null then
    if not (p_species=any(requested)) then raise exception 'INVALID_SPECIES'; end if;
    requested=array[p_species];
  end if;

  registered=array(
    select unnest(requested)
    except
    select f.species from public.baba_fish_discoveries f
      where f.member_id=p_target and f.location=p_location
    order by 1
  );
  additions=array(
    select species from unnest(requested) as fish(species)
    where seen->(p_location||'/'||species) is distinct from 'true'::jsonb
  );
  insert into public.baba_admin_journal_log
    (admin_id,request_id,member_id,hero,location,requested_species,registered,seen_added)
  values (p_admin,p_request,p_target,p_hero,p_location,p_species,registered,additions);

  if cardinality(additions)>0 then
    select jsonb_object_agg(p_location||'/'||species,true) into changes
      from unnest(additions) as fish(species);
    actor=actor||jsonb_build_object(
      'seen',seen||changes,
      'count',coalesce((actor->>'count')::bigint,0)+cardinality(additions)
    );
  end if;
  if cardinality(additions)>0 or cardinality(registered)>0 then
    update public.baba_rpg_profiles
    set state=jsonb_set(state,array['crew',p_hero],actor,false),revision=revision+1
    where member_id=p_target;
  end if;
  return jsonb_build_object('added',cardinality(registered),'seenAdded',cardinality(additions));
end;
$function$;
revoke all on function public.baba_admin_journal_mark(text,text,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.baba_admin_journal_mark(text,text,text,text,text,uuid) to service_role;

-- The first dated observation, whether actual or corrected, determines
-- discovery order. Later catches never advance an existing completion time.
create or replace function public.baba_journal(p_member text)
returns jsonb
language sql stable security invoker
set search_path=public,pg_temp
as $function$
with discoveries as (
  select location,species,min(caught_at) filter(where admin) as registered_at
  from public.baba_fish_discoveries where member_id=p_member
  group by location,species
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
    jsonb_build_object('location',d.location,'species',d.species) ||
    case when d.registered_at is null then '{}'::jsonb
         else jsonb_build_object('admin',true,'registeredAt',d.registered_at) end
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
