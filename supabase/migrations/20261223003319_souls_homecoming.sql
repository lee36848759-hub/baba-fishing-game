-- 29. 잃어버린 영혼. 30. 집으로 uses the original catalog of each catch.
set local lock_timeout = '4s';
alter table public.baba_game_plays_v3 add column if not exists home_source text;

do $souls$
declare
  roster constant text[] := array[
    '백익다랑어', '장미빛천사잉어', '성가은줄돔', '새벽비단베타', '성운수염고래',
    '은종메기', '수호백상어', '백야날치', '순백월광돔', '성문바리',
    '여명꽃놀래기', '해무리복', '일광검새치', '홍염황금잉어', '불꽃갈기쏠배감펭',
    '석양공작어', '흑점고래상어', '태양수염메기', '적양불상어', '금빛일륜어',
    '북두칠성다랑어', '은하비단잉어', '초승달깃돔', '밤하늘혹등고래', '별무리동자개',
    '유성청상아리', '견우별날치', '심야청금바리', '새별홍연어', '오로라꼬리베타',
    '청옥황줄돔', '석류석다금바리', '빙정검새치', '무지개금룡어', '홍수정가시감펭',
    '녹주석참치', '금강석가시복', '자수정해마', '청금강상어', '오색광범고래',
    '이슬민트고등어', '벚꽃수염잉어', '라일락줄돔', '복숭아빛돔', '산들바람날치',
    '달맞이솜메기', '수국구름바리', '꽃잎비단금붕어', '화령용어', '뇌운마상어',
    '창공황제새치', '하늘눈긴수염고래', '푸른성벽철갑어', '황혼등불아귀', '금관참다랑어',
    '붉은천문바리', '백금비룡장어', '천궁별가오리', '천해점박이고래상어', '북극성황금철갑어'
  ];
  location_check text;
  changes text[] := '{}';
  previous_sql text;
begin
  select pg_get_expr(conbin,conrelid) into strict location_check
    from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass
      and conname='baba_game_plays_v3_location_check' and contype='c';
  if strpos(location_check,quote_literal('lostSouls'))=0
     or strpos(location_check,quote_literal('homecoming'))=0 then
    changes := array_append(changes, format(
      'drop constraint baba_game_plays_v3_location_check,
       add constraint baba_game_plays_v3_location_check
         check ((%s) or location in (''lostSouls'',''homecoming''))',location_check));
  end if;

  if not exists (select from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass and conname='baba_lost_souls_species_check') then
    changes := array_append(changes, format(
      'add constraint baba_lost_souls_species_check check (
         location<>''lostSouls'' or (
           (species=any(%1$L::text[])) is true and
           (second_fish is null or (second_fish->>''name''=any(%1$L::text[])) is true)
         ))',roster));
  end if;
  -- The quota RPC inserts the play before the same transaction records its source.
  -- A provisional entry cannot be landed until that second step has succeeded.
  if not exists (select from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass and conname='baba_home_source_check') then
    changes := array_append(changes,
      'add constraint baba_home_source_check check (
         case when location=''homecoming'' then
           (home_source is null and caught_at is null) or
           (home_source is not null and home_source not in ('''',''homecoming'',''blackRoad'',''witchIsland''))
         else home_source is null end)');
  end if;
  if cardinality(changes)>0 then
    execute 'alter table public.baba_game_plays_v3 ' || array_to_string(changes,', ');
  end if;

  if not exists (select from public.baba_catalog where location='lostSouls') then
    previous_sql := rtrim(pg_get_viewdef('public.baba_catalog'::regclass,false),E'; \t\r\n');
    execute format(
      'create or replace view public.baba_catalog with (security_invoker=true) as
       %s union all select ''lostSouls''::text, unnest(%L::text[])',
       previous_sql,roster);
  end if;
  if cardinality(roster)<>60
     or (select count(*) from public.baba_catalog where location='lostSouls')<>60
     or (select count(distinct species) from public.baba_catalog where location='lostSouls')<>60
     or exists (select unnest(roster) except select species from public.baba_catalog where location='lostSouls')
     or exists (select from public.baba_catalog where location='homecoming') then
    raise exception 'Inconsistent lostSouls catalog';
  end if;
end $souls$;

-- Quest and mastery awards are never stock. Only the administrator can grant
-- the garments. Player-to-player mail, trade and auctions exclude all six.
do $bound$
declare
  relation regclass;
  item_column text;
  rule text;
begin
  for relation,item_column in
    select * from (values
      ('public.baba_market_listings'::regclass,'item'),
      ('public.baba_market_buy_requests'::regclass,'item'),
      ('public.baba_auction_lots'::regclass,'item'),
      ('public.baba_rpg_member_grants'::regclass,'item_id'),
      ('public.baba_mail_letters'::regclass,'items'),
      ('public.baba_mail_broadcasts'::regclass,'items')
    ) as routes(target,col)
  loop
    if not exists (select from pg_catalog.pg_constraint
                    where conrelid=relation and conname='baba_bound_soul_items') then
      rule := case
        when relation='public.baba_mail_letters'::regclass then
          $mail$not jsonb_path_exists(items, '$[*].id ? (@ like_regex "(^|_)(angelRosary|polarSeal)$")')
              and (broadcast_id is not null or not jsonb_path_exists(items,
                '$[*].id ? (@ like_regex "(^|_)soul(Hat|Shirt|Pants|Boots)$")'))$mail$
        when item_column='items' then
          $mail$not jsonb_path_exists(items, '$[*].id ? (@ like_regex "(^|_)(angelRosary|polarSeal)$")')$mail$
        when item_column='item_id' then
          'item_id !~ ''(^|_)(angelRosary|polarSeal)$'''
        else 'item !~ ''(^|_)(angelRosary|polarSeal|soulHat|soulShirt|soulPants|soulBoots)$''' end;
      execute format('alter table %s add constraint baba_bound_soul_items check (%s)',relation,rule);
    end if;
  end loop;
end $bound$;

CREATE OR REPLACE FUNCTION public.baba_rpg_commit(m text, n text, rev bigint, body jsonb, op text, id uuid, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
 prev jsonb;
 actual bigint;
 base jsonb := '{}';
 f jsonb;
 pending jsonb;
 road_id uuid;
 next_id uuid;
 native_point text;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(m,311));
 SELECT result INTO prev FROM baba_rpg_receipts WHERE member_id=m AND action=op AND request_id=id;
 IF FOUND THEN RETURN prev; END IF;
 SELECT revision,state->'trips'->(id::text) INTO actual,pending FROM baba_rpg_profiles WHERE member_id=m;
 IF coalesce(actual,0)<>rev THEN RAISE EXCEPTION 'RPG_CONFLICT'; END IF;

 IF op='start' THEN
  -- Never let a second-stage identifier start another trip.
  IF pending ? 'roadPlayId' OR EXISTS (
    SELECT FROM baba_rpg_receipts WHERE member_id=m AND action='saveCatch' AND request_id=id
  ) THEN RAISE EXCEPTION 'INVALID_PLAY'; END IF;
  f=payload->'catch';
  IF f->>'loc'='blackRoad' AND (f ? 'secondFish' OR f ? 'nextFight' OR
    (body->'trips'->(id::text)->'nextFight'->>'boss') IS DISTINCT FROM 'true') THEN
    RAISE EXCEPTION 'INVALID_PLAY';
  END IF;
  base=baba_rpg_start_with_quota(id,m,n,f->>'loc',f->>'name',(f->>'kg')::numeric,(f->>'cm')::integer,
    (f->>'score')::integer,coalesce((f->>'bungman')::boolean,false));
  IF f->>'loc'='homecoming' THEN
    -- Preserve the original quota destination on the play. Only the server's
    -- authentic ticket determines which catalog receives credit after landing.
    native_point=body->'trips'->(id::text)->>'homeSource';
    IF native_point IS NULL OR native_point IN ('homecoming','blackRoad','witchIsland')
       OR native_point IS DISTINCT FROM f->>'homeSource'
       OR NOT EXISTS (SELECT FROM public.baba_catalog a
          WHERE a.location=native_point AND a.species=f->>'name')
       OR (f ? 'secondFish' AND NOT EXISTS (SELECT FROM public.baba_catalog a
          WHERE a.location=native_point AND a.species=f->'secondFish'->>'name'))
    THEN RAISE EXCEPTION 'INVALID_PLAY'; END IF;
    UPDATE public.baba_game_plays_v3 p
       SET home_source=native_point, second_fish=f->'secondFish'
     WHERE p.id=baba_rpg_commit.id AND p.member_id=m AND p.location='homecoming'
       AND p.species=f->>'name' AND p.caught_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_PLAY'; END IF;
  ELSIF f->'secondFish' IS NOT NULL THEN
    UPDATE baba_game_plays_v3 SET second_fish=f->'secondFish'
    WHERE baba_game_plays_v3.id=baba_rpg_commit.id AND member_id=m;
  END IF;
  base=base||(payload-'remaining');
 ELSIF op='rpg' AND payload ? 'crafted' THEN
  base=jsonb_build_object('crafted',payload->>'crafted');
 ELSIF op='saveCatch' THEN
  base=payload;
  IF payload ? 'roadPlayId' THEN
    road_id=(payload->>'roadPlayId')::uuid;
    -- Take identity and measurements from the committed first receipt. Never
    -- turn the boss into a catch merely because it was rolled or displayed.
    SELECT result->'nextFight' INTO f FROM baba_rpg_receipts
     WHERE member_id=m AND action='saveCatch' AND request_id=road_id
       AND result->>'nextPlayId'=id::text;
    IF f->>'roadPlayId' IS DISTINCT FROM road_id::text OR
       pending->>'roadPlayId' IS DISTINCT FROM road_id::text OR
       pending->>'loc' IS DISTINCT FROM 'blackRoad' OR
       f->>'boss' IS DISTINCT FROM 'true' OR coalesce((f->>'overload')::boolean,false) THEN
      RAISE EXCEPTION 'INVALID_OR_EXPIRED_PLAY';
    END IF;
    UPDATE baba_game_plays_v3 p
       SET second_fish=jsonb_build_object('name',f->>'name','kg',f->'kg','cm',f->'cm','landedAt',statement_timestamp())
     WHERE p.id=road_id AND p.member_id=m AND p.location='blackRoad'
       AND p.caught_at IS NOT NULL AND p.second_fish IS NULL
       AND p.started_at>=statement_timestamp()-interval '24 hours';
    IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_OR_EXPIRED_PLAY'; END IF;
  ELSE
    IF pending->>'loc'='blackRoad' OR payload ? 'nextPlayId' THEN
      next_id=(payload->>'nextPlayId')::uuid;
      f=payload->'nextFight';
      IF next_id IS NULL OR next_id=id OR pending->>'loc' IS DISTINCT FROM 'blackRoad' OR
         f->>'roadPlayId' IS DISTINCT FROM id::text OR f->>'loc' IS DISTINCT FROM 'blackRoad' OR
         f->>'boss' IS DISTINCT FROM 'true' OR (f-'roadPlayId') IS DISTINCT FROM pending->'nextFight' OR
         body->'trips'->(next_id::text) IS DISTINCT FROM f OR
         EXISTS (SELECT FROM baba_game_plays_v3 p WHERE p.id=next_id) THEN
        RAISE EXCEPTION 'INVALID_OR_EXPIRED_PLAY';
      END IF;
    END IF;
    IF NOT baba_v3_land(m,id) THEN RAISE EXCEPTION 'INVALID_OR_EXPIRED_PLAY'; END IF;
  END IF;
 END IF;
 INSERT INTO baba_rpg_profiles VALUES(m,rev+1,body)
 ON CONFLICT(member_id) DO UPDATE SET revision=excluded.revision,state=excluded.state;
 INSERT INTO baba_rpg_receipts VALUES(m,op,id,base);
 RETURN base;
END $function$;

-- Retain all existing timed and sequential batches. Only the two ordinary
-- rows need projection to their native point for the shared discovery log.
create or replace view public.baba_landed_fish with (security_invoker=true) as
select p.id,p.member_id,p.nickname,coalesce(p.home_source,p.location) as location,
       p.species,p.weight_kg,p.length_cm,p.caught_at
from public.baba_game_plays_v3 p where p.caught_at is not null
union all
select p.id,p.member_id,p.nickname,coalesce(p.home_source,p.location),
       p.second_fish->>'name',(p.second_fish->>'kg')::numeric,(p.second_fish->>'cm')::integer,
       coalesce((p.second_fish->>'landedAt')::timestamptz,p.caught_at)
from public.baba_game_plays_v3 p where p.caught_at is not null and p.second_fish is not null
union all
select p.id,p.member_id,p.nickname,p.location,
       f.item->>'name',(f.item->>'kg')::numeric,(f.item->>'cm')::integer,p.caught_at
from public.baba_game_plays_v3 p
cross join lateral jsonb_array_elements(p.dark_catches) with ordinality f(item,pos)
where p.location='darkSea' and p.caught_at is not null and p.dark_catches is not null and f.pos>1
union all
select p.id,p.member_id,p.nickname,p.location,
       f.item->>'name',(f.item->>'kg')::numeric,(f.item->>'cm')::integer,(f.item->>'landedAt')::timestamptz
from public.baba_game_plays_v3 p
cross join lateral jsonb_array_elements(p.poseidon_catches) with ordinality f(item,pos)
where p.location='poseidonSea' and p.caught_at is not null and p.poseidon_catches is not null and f.pos>1
union all
select p.id,p.member_id,p.nickname,p.location,
       f.item->>'name',(f.item->>'kg')::numeric,(f.item->>'cm')::integer,p.caught_at
from public.baba_game_plays_v3 p
cross join lateral jsonb_array_elements(p.ocean_catches) with ordinality f(item,pos)
where p.location='oceanLight' and p.caught_at is not null and p.ocean_catches is not null and f.pos>1;

-- The master title is a display badge, never a fake catalog location.
-- XP curve 8: the active character must have reached level 200 (83,650 XP).
CREATE OR REPLACE FUNCTION public.baba_journal(p_member text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
), completed_points as (
  select member_id,array_agg(location order by location) as badges,
    jsonb_object_agg(location,place) filter(where place<=10) as ranks
  from ranked group by member_id
), members as (
  select m.member_id,m.ranks,
    case when cardinality(m.badges)=(select count(distinct location) from public.baba_catalog)
         and exists (
           select from public.baba_rpg_profiles p where p.member_id=m.member_id
           and case when jsonb_typeof(p.state #> array['crew',p.state->>'active','xp'])='number'
               then (p.state #>> array['crew',p.state->>'active','xp'])::numeric>=83650 else false end
         ) then array_append(m.badges,'master') else m.badges end as badges
  from completed_points m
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
     leaders as (select member_id from top_ten union select member_id from fish_ten),
     completed_points as (
       select t.member_id,array(select a.location from public.baba_masters a
         where a.member_id=t.member_id order by a.location) as badges
       from leaders t
     ), members as materialized (
       select m.member_id,
         case when cardinality(m.badges)=(select count(distinct location) from public.baba_catalog)
         and exists (
           select from public.baba_rpg_profiles p where p.member_id=m.member_id
           and case when jsonb_typeof(p.state #> array['crew',p.state->>'active','xp'])='number'
               then (p.state #>> array['crew',p.state->>'active','xp'])::numeric>=83650 else false end
         ) then array_append(m.badges,'master') else m.badges end as badges
       from completed_points m
     ),
     personal as (select * from monthly where member_id=p_member order by score desc,caught_at,id limit 20)
  select jsonb_build_object(
    'top',coalesce((select jsonb_agg((to_jsonb(t)-'member_id'-'id'-'place'||jsonb_build_object('badges',(select m.badges from members m where m.member_id=t.member_id))) order by place) from top_ten t),'[]'),
    'myOverall',(select jsonb_build_object('rank',place,'species',species,'weight_kg',weight_kg,'length_cm',length_cm)
                 from overall_ranked where member_id=p_member),
    'speciesTop',coalesce((select jsonb_agg((to_jsonb(t)-'member_id'-'id'||jsonb_build_object('badges',(select m.badges from members m where m.member_id=t.member_id))) order by weight_kg desc,length_cm desc,caught_at,id) from fish_ten t),'[]'),
    'mine',coalesce((select jsonb_agg(to_jsonb(t)-'member_id'-'id' order by score desc,caught_at,id) from personal t),'[]'));
$function$;
