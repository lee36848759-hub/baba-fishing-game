-- 대양을 가르는 빛. The regular cast RPC reserves one trip. A successful replay
-- is one timed record for this point and individual fish for the journal.
set local lock_timeout = '4s';

alter table public.baba_game_plays_v3
  add column if not exists ocean_catches jsonb,
  add column if not exists ocean_kg numeric(14,2);

do $ocean$
declare
  roster constant text[] := array[
    '번개참다랑어', '은띠참다랑어', '물안개참다랑어', '금점참다랑어', '초승달참다랑어',
    '물결참다랑어', '금낫황다랑어', '햇살황다랑어', '새벽별황다랑어', '북두황다랑어',
    '흰줄가다랑어', '별가루가다랑어', '금실가다랑어', '달그림자가다랑어', '비취날개다랑어',
    '눈꽃날개다랑어', '자수정눈다랑어', '여명눈다랑어', '밤바다참다랑어', '북극성참다랑어',
    '푸른줄청새치', '은실청새치', '보라안개청새치', '해류청새치', '금모래청새치',
    '달무리청새치', '은하돛새치', '물빛돛새치', '오로라돛새치', '금테돛새치',
    '흑진주녹새치', '천둥녹새치', '서리백새치', '산호빛백새치', '바람깃청새치',
    '유성청새치', '달검황새치', '태양황새치', '혜성황새치', '극광황새치'
  ];
  previous_sql text;
  location_check text;
  old_filter constant text := $old$'whaleWing','kuwaTreasure')$old$;
  new_filter constant text := $new$'whaleWing','kuwaTreasure','oceanCompass')$new$;
begin
  select pg_get_expr(conbin,conrelid) into strict location_check from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass
      and conname='baba_game_plays_v3_location_check' and contype='c';
  if strpos(location_check,quote_literal('oceanLight'))=0 then
    execute format(
      'alter table public.baba_game_plays_v3
       drop constraint baba_game_plays_v3_location_check,
       add constraint baba_game_plays_v3_location_check check ((%s) or location=''oceanLight'')',
       location_check);
  end if;

  -- Even the ordinary single-fish landing function cannot close this play.
  if not exists (select from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass and conname='baba_ocean_batch_check') then
    alter table public.baba_game_plays_v3 add constraint baba_ocean_batch_check check (
      case when location <> 'oceanLight' then ocean_catches is null and ocean_kg is null
           when second_fish is not null or bungman_free then false
           when caught_at is null then ocean_catches is null and ocean_kg is null
           else ocean_catches is not null and jsonb_typeof(ocean_catches)='array'
             and jsonb_array_length(ocean_catches)>=5 and ocean_kg is not null and ocean_kg>0
             and caught_at>=started_at+interval '90 seconds' end
    );
  end if;

  if not exists (select from public.baba_catalog where location='oceanLight') then
    previous_sql := rtrim(pg_get_viewdef('public.baba_catalog'::regclass,false),E'; \t\r\n');
    execute format(
      'create or replace view public.baba_catalog with (security_invoker=true) as
       %s union all select ''oceanLight''::text, unnest(%L::text[])',
       previous_sql,roster);
  end if;
  if (select count(*) from public.baba_catalog where location='oceanLight') <> 40
     or (select count(distinct species) from public.baba_catalog where location='oceanLight') <> 40
     or exists (select unnest(roster) except select species from public.baba_catalog where location='oceanLight') then
    raise exception 'Inconsistent oceanLight catalog';
  end if;

  -- The base row already accounts for the first (highest-scoring) fish.
  previous_sql := rtrim(pg_get_viewdef('public.baba_landed_fish'::regclass,false),E'; \t\r\n');
  if strpos(previous_sql,'ocean_catches')=0 then
    execute 'create or replace view public.baba_landed_fish with (security_invoker=true) as '
    || previous_sql || $tail$
      union all
      select p.id,p.member_id,p.nickname,p.location,
             f.item->>'name',(f.item->>'kg')::numeric,(f.item->>'cm')::integer,p.caught_at
      from public.baba_game_plays_v3 p
      cross join lateral jsonb_array_elements(p.ocean_catches) with ordinality f(item,pos)
      where p.location='oceanLight' and p.caught_at is not null and p.ocean_catches is not null and f.pos>1
    $tail$;
  end if;

  previous_sql := pg_get_functiondef('public.baba_kingdom_news()'::regprocedure);
  if strpos(previous_sql,new_filter)=0 then
    if cardinality(string_to_array(previous_sql,old_filter)) <> 2 then
      raise exception 'Unexpected treasure news filter';
    end if;
    execute replace(previous_sql,old_filter,new_filter);
  end if;
end;
$ocean$;

create index if not exists baba_ocean_month_idx on public.baba_game_plays_v3(caught_at,member_id)
  where location='oceanLight' and caught_at is not null;

create or replace trigger baba_ocean_news_on_finish after insert on public.baba_rpg_receipts
  for each row when (new.action='oceanFinish' and new.result->>'completed'='true'
    and jsonb_typeof(new.result->'kingdomDrops')='array' and new.result->'kingdomDrops'<>'[]'::jsonb)
  execute function public.baba_kingdom_news();

-- One best successful run per member, using the same tie breaks for display
-- and payment. Half-open KST month boundaries use the server landing time.
create or replace function baba_raid.ocean_winners(p_month date)
returns table(member_id text,nickname text,kg numeric,fish_count integer,place bigint)
language sql stable security invoker set search_path = pg_catalog
as $winners$
  with best as (
    select distinct on (p.member_id) p.member_id,p.nickname,p.id,p.caught_at,p.ocean_kg,
           jsonb_array_length(p.ocean_catches) as fish_count
    from public.baba_game_plays_v3 p
    where p.location='oceanLight' and p.caught_at>=p_month::timestamp at time zone 'Asia/Seoul'
      and p.caught_at<(p_month+interval '1 month') at time zone 'Asia/Seoul'
    order by p.member_id,p.ocean_kg desc,fish_count desc,p.caught_at,p.id
  )
  select b.member_id,b.nickname,b.ocean_kg,b.fish_count,
         row_number() over (order by b.ocean_kg desc,b.fish_count desc,b.caught_at,b.id)
  from best b
$winners$;
revoke all on function baba_raid.ocean_winners(date) from public,anon,authenticated;
grant execute on function baba_raid.ocean_winners(date) to service_role;

create or replace function public.baba_ocean_rank(p_member text)
returns jsonb language sql stable security invoker set search_path = pg_catalog
as $rank$
  with contest as (
    select date_trunc('month',statement_timestamp() at time zone 'Asia/Seoul')::date as month_start
  ), ranked as (
    select w.place,w.kg,w.fish_count,coalesce(n.nickname,w.nickname) as nickname,
           w.member_id=p_member as mine
    from contest c cross join lateral baba_raid.ocean_winners(c.month_start) w
    left join public.baba_rpg_member_names n on n.member_id=w.member_id
  )
  select jsonb_build_object(
    'month',(select to_char(month_start,'YYYY-MM') from contest),
    'rows',coalesce(jsonb_agg(jsonb_build_object(
      'rank',place,'nickname',nickname,'totalWeight',kg,'count',fish_count,'mine',mine
    ) order by place) filter (where place<=100),'[]'::jsonb),
    'best',coalesce(max(kg) filter (where mine),0),
    'rank',max(place) filter (where mine)
  ) from ranked
$rank$;
revoke all on function public.baba_ocean_rank(text) from public,anon,authenticated;
grant execute on function public.baba_ocean_rank(text) to service_role;

-- The Edge Function authenticates the member and replays the server-issued
-- ticket. Only the service role may pass that replay and the updated profile.
create or replace function public.baba_ocean_finish(m text,rev bigint,body jsonb,id uuid,payload jsonb)
returns jsonb language plpgsql security invoker set search_path = pg_catalog
as $finish$
declare
  receipt jsonb;
  original jsonb;
  actual bigint;
  pending jsonb;
  hero text;
  started timestamptz;
  stamp timestamptz;
  month_start timestamp;
  won boolean;
  abandoned boolean;
  landed integer;
  fish jsonb;
  head jsonb;
  total numeric;
  best numeric;
  top_xp integer;
  final_state jsonb;
  field text;
  path text[];
begin
  if nullif(m,'') is null or id is null then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;
  -- Serialize against the existing KST month close before taking member locks.
  perform pg_advisory_xact_lock_shared(419882,361);
  perform pg_advisory_xact_lock(hashtextextended(m,311));
  select r.result into receipt from public.baba_rpg_receipts r
    where r.member_id=m and r.action='oceanFinish' and r.request_id=baba_ocean_finish.id;
  if found then return receipt; end if;

  select p.revision,p.state into actual,original from public.baba_rpg_profiles p
    where p.member_id=m for update;
  if not found then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;
  if actual is distinct from rev then raise exception 'RPG_CONFLICT'; end if;
  pending := original->'trips'->(id::text);
  hero := pending->>'hero';
  if pending->>'loc' is distinct from 'oceanLight'
     or pending #>> '{dark,context,loc}' is distinct from 'oceanLight'
     or nullif(hero,'') is null or jsonb_typeof(original->'crew'->hero) is distinct from 'object' then
    raise exception 'INVALID_OR_EXPIRED_PLAY';
  end if;
  select g.started_at into started from public.baba_game_plays_v3 g
    where g.id=baba_ocean_finish.id and g.member_id=m and g.location='oceanLight'
      and g.caught_at is null and g.ocean_catches is null for update;
  stamp := clock_timestamp();
  if started is null or started<stamp-interval '24 hours' then
    raise exception 'INVALID_OR_EXPIRED_PLAY';
  end if;

  if jsonb_typeof(payload->'abandoned') is distinct from 'boolean'
     or jsonb_typeof(payload->'completed') is distinct from 'boolean'
     or jsonb_typeof(payload->'count') is distinct from 'number'
     or jsonb_typeof(payload->'totalWeight') is distinct from 'number'
     or jsonb_typeof(payload->'xp') is distinct from 'number'
     or jsonb_typeof(payload->'bookXp') is distinct from 'number'
     or jsonb_typeof(payload->'catches') is distinct from 'array'
     or jsonb_typeof(body->'crew'->hero) is distinct from 'object'
     or jsonb_typeof(body->'trips') is distinct from 'object' then
    raise exception 'INVALID_OCEAN_RESULT';
  end if;
  won := (payload->>'completed')::boolean;
  abandoned := (payload->>'abandoned')::boolean;
  landed := (payload->>'count')::integer;
  fish := payload->'catches';
  if not abandoned and stamp<started+interval '90 seconds' then
    raise exception 'OCEAN_TOO_EARLY';
  end if;
  if landed<0 or won is distinct from (not abandoned and landed>=5) then
    raise exception 'INVALID_OCEAN_RESULT';
  end if;

  if won then
    head := fish->0;
    if jsonb_array_length(fish)<>landed or exists (
      select from jsonb_array_elements(fish) f(item)
      left join public.baba_catalog c on c.location='oceanLight' and c.species=f.item->>'name'
      where c.species is null or f.item->>'boss'='true'
         or num_nonnulls(nullif(f.item->'champion'='true'::jsonb,false),
                         nullif(f.item->'mega'='true'::jsonb,false),
                         nullif(f.item->'ultra'='true'::jsonb,false))<>1
         or jsonb_typeof(f.item->'kg') is distinct from 'number'
         or (f.item->>'kg')::numeric not between .01 and 999999.99
         or round((f.item->>'kg')::numeric,2)<>(f.item->>'kg')::numeric
         or jsonb_typeof(f.item->'cm') is distinct from 'number' or (f.item->>'cm')::integer<=0
         or jsonb_typeof(f.item->'price') is distinct from 'number' or (f.item->>'price')::integer<0
         or jsonb_typeof(f.item->'score') is distinct from 'number'
         or (f.item->>'score')::integer>(head->>'score')::integer
         or (f.item->>'score')::integer<>(f.item->>'kg')::numeric*100+10*(f.item->>'cm')::integer
    ) then raise exception 'INVALID_OCEAN_RESULT'; end if;

    -- Total weight is independent of the score order and the top two grades.
    select sum((f.item->>'kg')::numeric) into total from jsonb_array_elements(fish) f(item);
    select sum(x.reward) into top_xp from (
      select case when f.item->>'ultra'='true' then 10 when f.item->>'mega'='true' then 5 else 2 end reward
      from jsonb_array_elements(fish) f(item) order by reward desc limit 2
    ) x;
    if total<>(payload->>'totalWeight')::numeric or (payload->>'bookXp')::integer<0
       or (payload->>'xp')::integer<>top_xp+(payload->>'bookXp')::integer
       or (body->'crew'->hero->>'xp')::bigint is distinct from
           (original->'crew'->hero->>'xp')::bigint+(payload->>'xp')::integer then
      raise exception 'INVALID_OCEAN_RESULT';
    end if;
    update public.baba_game_plays_v3 g
      set species=head->>'name',weight_kg=(head->>'kg')::numeric,
          length_cm=(head->>'cm')::integer,score=(head->>'score')::integer,
          caught_at=stamp,ocean_catches=fish,ocean_kg=total
      where g.id=baba_ocean_finish.id and g.member_id=m;
    final_state := body;
  else
    if jsonb_array_length(fish)<>0 or (payload->>'xp')::integer<>0
       or (payload->>'bookXp')::integer<>0 or (payload->>'totalWeight')::numeric<>0 then
      raise exception 'INVALID_OCEAN_RESULT';
    end if;
    -- No fish, inventory or experience changes on failure. Keep replayed wear
    -- on the caster's gear or its unequipped copy in the shared stock.
    final_state := original;
    if (payload->>'championWear')::integer>0 then
      foreach field in array array['condition','starterCondition','wornStock'] loop
        path := array['crew',case when field='wornStock' then original->>'active' else hero end,field];
        if jsonb_typeof(body #> path)='object' then
          final_state := jsonb_set(final_state,path,body #> path);
        end if;
      end loop;
    end if;
  end if;
  update public.baba_rpg_profiles p
    set revision=actual+1,state=final_state #- array['trips',id::text]
    where p.member_id=m and p.revision=actual;
  if not found then raise exception 'RPG_CONFLICT'; end if;

  month_start := date_trunc('month',stamp at time zone 'Asia/Seoul');
  select coalesce(max(g.ocean_kg),0) into best from public.baba_game_plays_v3 g
    where g.member_id=m and g.location='oceanLight' and g.caught_at>=month_start at time zone 'Asia/Seoul'
      and g.caught_at<(month_start+interval '1 month') at time zone 'Asia/Seoul';
  receipt := payload || jsonb_build_object('best',best);
  insert into public.baba_rpg_receipts(member_id,action,request_id,result)
    values(m,'oceanFinish',id,receipt);
  return receipt;
end
$finish$;
revoke all on function public.baba_ocean_finish(text,bigint,jsonb,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.baba_ocean_finish(text,bigint,jsonb,uuid,jsonb) to service_role;

-- A unique monthly closing is created by the existing scheduled settlement.
-- Pay a separate top five once in that transaction, using normal member grants.
create table if not exists baba_raid.ocean_prizes (
  month_start date not null references public.baba_rank_closings(month_start),
  place smallint not null check (place between 1 and 5),
  member_id text not null,
  kg numeric(14,2) not null check (kg>0),
  fish_count integer not null check (fish_count>=5),
  coins integer not null check (coins>0),
  request_id uuid not null unique,
  primary key(month_start,place),
  unique(month_start,member_id)
);
alter table baba_raid.ocean_prizes enable row level security;
revoke all on baba_raid.ocean_prizes from public,anon,authenticated,service_role;

create or replace function baba_raid.pay_ocean_prizes()
returns trigger language plpgsql security invoker set search_path = pg_catalog
as $pay$
declare
  winner record;
  receipt uuid;
  amount integer;
begin
  for winner in select * from baba_raid.ocean_winners(new.month_start)
                where place<=5 order by member_id loop
    amount := (array[100000,70000,50000,30000,20000])[winner.place::integer];
    receipt := gen_random_uuid();
    insert into public.baba_rpg_member_names(member_id,nickname) values(winner.member_id,winner.nickname)
      on conflict(member_id) do nothing;
    perform public.baba_rpg_member_grant('ocean-monthly-rank',receipt,winner.member_id,
      (clock_timestamp() at time zone 'Asia/Seoul')::date,0,amount);
    insert into baba_raid.ocean_prizes(month_start,place,member_id,kg,fish_count,coins,request_id)
      values(new.month_start,winner.place,winner.member_id,winner.kg,winner.fish_count,amount,receipt);
  end loop;
  return new;
end
$pay$;
revoke all on function baba_raid.pay_ocean_prizes() from public,anon,authenticated,service_role;
create or replace trigger baba_pay_ocean_prizes after insert on public.baba_rank_closings
  for each row execute function baba_raid.pay_ocean_prizes();
