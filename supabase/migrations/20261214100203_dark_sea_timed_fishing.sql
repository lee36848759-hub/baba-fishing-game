-- One darkSea attempt consumes one ordinary quota row, even when it fails.
-- A normal single-fish landing cannot publish this row during a rolling update.
set local lock_timeout = '4s';
alter table public.baba_game_plays_v3
  add column dark_catches jsonb,
  drop constraint baba_game_plays_v3_location_check,
  add constraint baba_game_plays_v3_location_check check (location in (
    'fishing','rocks','deep','mystery','windmill','scylla','egghead','kingdom',
    'lighthouse','sunkenGate','dreamIsland','blackRoad','blackSea','descendantsSea','darkSea'
  )),
  add constraint baba_dark_batch_check check (
    case when location <> 'darkSea' then dark_catches is null
         when second_fish is not null then false
         when caught_at is null then dark_catches is null
         else dark_catches is not null and jsonb_typeof(dark_catches)='array'
              and jsonb_array_length(dark_catches)>=5
              and caught_at >= started_at + interval '120 seconds'
    end
  );

-- Keep the new branch of the union off the existing single-catch history.
create index baba_dark_completed_idx on public.baba_game_plays_v3 (member_id,caught_at)
  where location='darkSea' and caught_at is not null and dark_catches is not null;

do $catalog$
declare
  original text := rtrim(pg_get_viewdef('public.baba_catalog'::regclass,true),E'; \n\r\t');
begin
  if exists(select from public.baba_catalog where location='darkSea') then
    raise exception 'darkSea already in catalog';
  end if;
  execute 'create or replace view public.baba_catalog with (security_invoker=true) as ' || original || $extra$
    union all select 'darkSea'::text, unnest(array[
      '핏줄피라냐', '별가루피라냐', '초승달피라냐', '은갈기피라냐', '천둥피라냐', '청동눈피라냐', '청띠피라냐', '보랏빛소용돌이피라냐', '밤호랑이피라냐', '흑진주피라냐', '서리줄송곳니', '불씨송곳니', '달낫송곳니', '섬광송곳니', '벼락송곳니', '비취눈송곳니', '자줏빛띠송곳니', '회오리송곳니', '흑표송곳니', '유리송곳니', '붉은금도끼어', '황금점도끼어', '월식도끼어', '백금날도끼어', '균열도끼어', '핏눈도끼어', '검은띠도끼어', '심연도끼어', '줄범도끼어', '금강비늘도끼어', '푸른불등롱어', '반딧불등롱어', '그믐등롱어', '도깨비불등롱어', '뇌광등롱어', '홍옥눈등롱어', '녹띠등롱어', '안개등롱어', '잿불등롱어', '은하등롱어', '칼금날개치', '유성날개치', '반달날개치', '은화살날개치', '번갯불날개치', '공작눈날개치', '산호띠날개치', '폭풍날개치', '검은범날개치', '보름달날개치'
    ]::text[])
  $extra$;
  if not (select count(*)=50 and count(distinct nullif(btrim(species),''))=50
          from public.baba_catalog where location='darkSea') then
    raise exception 'darkSea needs 50 distinct species';
  end if;
end $catalog$;

-- The first catch is the best fish and already appears in the normal branch.
-- The journal, masters, monthly rankings and personal records all use this view.
create or replace view public.baba_landed_fish with (security_invoker=true) as
  select id,member_id,nickname,location,species,weight_kg,length_cm,caught_at
  from public.baba_game_plays_v3 where caught_at is not null
  union all
  select id,member_id,nickname,location,second_fish->>'name',
         (second_fish->>'kg')::numeric,(second_fish->>'cm')::integer,
         coalesce((second_fish->>'landedAt')::timestamptz,caught_at)
  from public.baba_game_plays_v3 where second_fish is not null and caught_at is not null
  union all
  select p.id,p.member_id,p.nickname,p.location,f.item->>'name',
         (f.item->>'kg')::numeric,(f.item->>'cm')::integer,p.caught_at
  from public.baba_game_plays_v3 p
  cross join lateral jsonb_array_elements(p.dark_catches) with ordinality f(item,position_in_batch)
  where p.location='darkSea' and p.caught_at is not null and p.dark_catches is not null
    and f.position_in_batch>1;

revoke all on public.baba_catalog,public.baba_landed_fish from public,anon,authenticated;
grant select on public.baba_catalog,public.baba_landed_fish to service_role;

-- Only the authenticated Edge handler supplies a replay result and a new profile.
-- The server clock, ownership, pending trip and receipt checks happen atomically.
create function public.baba_dark_finish(m text,rev bigint,body jsonb,id uuid,payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $finish$
declare
  receipt jsonb;
  original jsonb;
  actual bigint;
  pending jsonb;
  started timestamptz;
  at_time timestamptz;
  won boolean;
  abandoned boolean;
  landed integer;
  fish jsonb;
  best jsonb;
  final_state jsonb;
begin
  if nullif(m,'') is null or id is null then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;
  perform pg_advisory_xact_lock(hashtextextended(m,311));
  select r.result into receipt from public.baba_rpg_receipts r
    where r.member_id=m and r.action='darkFinish' and r.request_id=baba_dark_finish.id;
  if found then return receipt; end if;

  select p.revision,p.state into actual,original from public.baba_rpg_profiles p
    where p.member_id=m for update;
  if not found then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;
  if actual is distinct from rev then raise exception 'RPG_CONFLICT'; end if;
  pending := original->'trips'->(id::text);
  if pending->>'loc' is distinct from 'darkSea' or nullif(pending->>'hero','') is null
     or jsonb_typeof(original->'crew'->(pending->>'hero')) is distinct from 'object' then
    raise exception 'INVALID_OR_EXPIRED_PLAY';
  end if;
  select g.started_at into started from public.baba_game_plays_v3 g
    where g.id=baba_dark_finish.id and g.member_id=m and g.location='darkSea'
      and g.caught_at is null and g.dark_catches is null for update;
  at_time := clock_timestamp();
  if started is null or started<at_time-interval '24 hours' then
    raise exception 'INVALID_OR_EXPIRED_PLAY';
  end if;
  if jsonb_typeof(payload->'abandoned') is distinct from 'boolean'
     or jsonb_typeof(payload->'completed') is distinct from 'boolean'
     or jsonb_typeof(payload->'count') is distinct from 'number'
     or jsonb_typeof(payload->'xp') is distinct from 'number'
     or jsonb_typeof(payload->'catches') is distinct from 'array' then
    raise exception 'INVALID_DARK_RESULT';
  end if;
  won := (payload->>'completed')::boolean;
  abandoned := (payload->>'abandoned')::boolean;
  landed := (payload->>'count')::integer;
  fish := payload->'catches';
  if not abandoned and at_time<started+interval '120 seconds' then
    raise exception 'DARK_TOO_EARLY';
  end if;
  if landed<0 or won is distinct from (not abandoned and landed>=5) then
    raise exception 'INVALID_DARK_RESULT';
  end if;
  if won then
    if jsonb_array_length(fish)<>landed or (payload->>'xp')::integer<0
       or jsonb_typeof(body->'crew'->(pending->>'hero')) is distinct from 'object'
       or jsonb_typeof(body->'trips') is distinct from 'object' then
      raise exception 'INVALID_DARK_RESULT';
    end if;
    best := fish->0;
    if exists(
      select from jsonb_array_elements(fish) as f(item)
        left join public.baba_catalog c on c.location='darkSea' and c.species=f.item->>'name'
      where c.species is null
        or jsonb_typeof(f.item->'kg') is distinct from 'number' or (f.item->>'kg')::numeric<=0
        or jsonb_typeof(f.item->'cm') is distinct from 'number' or (f.item->>'cm')::integer<=0
        or jsonb_typeof(f.item->'price') is distinct from 'number' or (f.item->>'price')::integer<0
        or jsonb_typeof(f.item->'score') is distinct from 'number'
        or (f.item->>'score')::integer>(best->>'score')::integer
        or (f.item->>'score')::integer<>round((f.item->>'kg')::numeric*100)::integer+10*(f.item->>'cm')::integer
    ) then raise exception 'INVALID_DARK_RESULT'; end if;
    update public.baba_game_plays_v3 g
      set species=best->>'name',weight_kg=(best->>'kg')::numeric,
          length_cm=(best->>'cm')::integer,score=(best->>'score')::integer,
          caught_at=at_time,dark_catches=fish
      where g.id=baba_dark_finish.id and g.member_id=m;
    final_state := body;
  else
    if jsonb_array_length(fish)<>0 or (payload->>'xp')::integer<>0 then
      raise exception 'INVALID_DARK_RESULT';
    end if;
    -- A loss keeps all pre-existing inventory, including unrelated changes.
    -- No attempted reward from body can survive, even on early abandonment.
    final_state := original;
  end if;
  update public.baba_rpg_profiles p
    set revision=actual+1,state=final_state #- array['trips',id::text]
    where p.member_id=m and p.revision=actual;
  if not found then raise exception 'RPG_CONFLICT'; end if;
  insert into public.baba_rpg_receipts(member_id,action,request_id,result)
    values(m,'darkFinish',id,payload);
  return payload;
end $finish$;
revoke all on function public.baba_dark_finish(text,bigint,jsonb,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.baba_dark_finish(text,bigint,jsonb,uuid,jsonb) to service_role;
