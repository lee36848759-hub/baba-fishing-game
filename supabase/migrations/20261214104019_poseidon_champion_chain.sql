-- One quota row, one independent receipt per successful encounter. Poseidon
-- himself never becomes a catch or a fourth playable ticket.
set local lock_timeout = '4s';
alter table public.baba_game_plays_v3
  add column poseidon_catches jsonb,
  drop constraint baba_game_plays_v3_location_check,
  add constraint baba_game_plays_v3_location_check check (location in (
    'fishing','rocks','deep','mystery','windmill','scylla','egghead','kingdom',
    'lighthouse','sunkenGate','dreamIsland','blackRoad','blackSea','descendantsSea','darkSea','poseidonSea'
  )),
  add constraint baba_poseidon_batch_check check (
    case when location <> 'poseidonSea' then poseidon_catches is null
         when second_fish is not null then false
         when caught_at is null then poseidon_catches is null
         else poseidon_catches is not null and jsonb_typeof(poseidon_catches)='array'
              and jsonb_array_length(poseidon_catches) between 1 and 3
    end
  );

create index baba_poseidon_landed_idx on public.baba_game_plays_v3 (member_id,caught_at)
  where location='poseidonSea' and caught_at is not null and poseidon_catches is not null;

do $catalog$
declare
  catalog_sql text := rtrim(pg_get_viewdef('public.baba_catalog'::regclass,true),E'; \n\r\t');
  landed_sql text := rtrim(pg_get_viewdef('public.baba_landed_fish'::regclass,true),E'; \n\r\t');
begin
  if exists(select from public.baba_catalog where location='poseidonSea') then
    raise exception 'poseidonSea already in catalog';
  end if;
  execute 'create or replace view public.baba_catalog with (security_invoker=true) as ' || catalog_sql || $extra$
    union all select 'poseidonSea'::text, unnest(array[
      '백옥참돔', '물결관줄돔', '진주꽃감성돔', '수정방패돌돔', '서리깃벵에돔', '해신의왕관돔',
      '새벽별다랑어', '파도갈퀴참치', '은하점다랑어', '빙정비늘참치', '여명날개다랑어', '천궁참다랑어',
      '별돛새치', '청백줄황새치', '진주부채새치', '유리돛청새치', '바람깃황새치', '해신의백창새치',
      '백야비행어', '물비단날치', '진주깃나비날치', '얼음날개날치', '하늘꼬리날치', '백봉황날치',
      '별빛비단잉어', '구름띠용잉어', '진주방울잉어', '연꽃비늘잉어', '여울꼬리비단잉어', '금관백룡잉어',
      '별무리용어', '파도수염용어', '월광여의주용어', '벽옥갑용어', '흰갈기용어', '천년백룡어',
      '별눈백상어', '은줄범상어', '진주점상어', '빙하갑상어', '눈꽃지느러미상어', '신전수문백상어',
      '새벽별철갑상어', '청류철갑상어', '진주등철갑상어', '수정탑철갑상어', '흰깃철갑상어', '옥좌황제철갑상어',
      '별가시쏠배감펭', '유백줄쏠배감펭', '꽃진주볼락', '빙벽쏨뱅이', '흰공작쏠배감펭', '태양관사자쏠배감펭',
      '별자리매가오리', '물결띠쥐가오리', '우윳빛점가오리', '수정날개가오리', '비단너울가오리', '백옥신전의쥐가오리'
    ]::text[])
  $extra$;
  if not (select count(*)=60 and count(distinct nullif(btrim(species),''))=60
          from public.baba_catalog where location='poseidonSea') then
    raise exception 'poseidonSea needs 60 distinct species';
  end if;

  -- The existing first-fish branch retains its initial timestamp. Later
  -- landings can cross a month boundary and have their own timestamps.
  execute 'create or replace view public.baba_landed_fish with (security_invoker=true) as ' || landed_sql || $extra$
    union all
    select p.id,p.member_id,p.nickname,p.location,f.item->>'name',
           (f.item->>'kg')::numeric,(f.item->>'cm')::integer,(f.item->>'landedAt')::timestamptz
      from public.baba_game_plays_v3 p
      cross join lateral jsonb_array_elements(p.poseidon_catches) with ordinality f(item,position_in_batch)
     where p.location='poseidonSea' and p.caught_at is not null and p.poseidon_catches is not null
       and f.position_in_batch>1
  $extra$;
end $catalog$;

revoke all on public.baba_catalog,public.baba_landed_fish from public,anon,authenticated;
grant select on public.baba_catalog,public.baba_landed_fish to service_role;

create function public.baba_poseidon_land(m text,rev bigint,body jsonb,id uuid,payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $land$
declare
  current_id uuid := id;
  root_id uuid;
  next_id uuid;
  actual bigint;
  receipt jsonb;
  original jsonb;
  pending jsonb;
  queued jsonb;
  catches jsonb;
  stage integer;
  play public.baba_game_plays_v3%rowtype;
  landed_at timestamptz;
begin
  if nullif(m,'') is null or current_id is null then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;
  perform pg_advisory_xact_lock(hashtextextended(m,311));
  select r.result into receipt from public.baba_rpg_receipts r
   where r.member_id=m and r.action='saveCatch' and r.request_id=current_id;
  if found then return receipt; end if;

  select p.revision,p.state into actual,original from public.baba_rpg_profiles p
    where p.member_id=m for update;
  if not found then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;
  if actual is distinct from rev then raise exception 'RPG_CONFLICT'; end if;
  pending := original->'trips'->(current_id::text);
  if pending->>'loc' is distinct from 'poseidonSea'
     or nullif(pending->>'hero','') is null
     or jsonb_typeof(original->'crew'->(pending->>'hero')) is distinct from 'object'
     or jsonb_typeof(body->'crew'->(pending->>'hero')) is distinct from 'object'
     or jsonb_typeof(body->'trips') is distinct from 'object' or body->'trips' ? current_id::text
     or (pending->'champion' is distinct from 'true'::jsonb and pending->'mega' is distinct from 'true'::jsonb)
     or pending->>'boss'='true' or pending->>'overload'='true' or pending->>'doubleHit'='true'
     or payload->>'landedDrop' is distinct from pending->>'drop'
     or not exists(select from public.baba_catalog c
                    where c.location='poseidonSea' and c.species=pending->>'name') then
    raise exception 'INVALID_OR_EXPIRED_PLAY';
  end if;

  root_id := coalesce((pending->>'poseidonPlayId')::uuid,current_id);
  select g.* into play from public.baba_game_plays_v3 g
    where g.id=root_id and g.member_id=m and g.location='poseidonSea' for update;
  landed_at := clock_timestamp();
  if not found or play.started_at<landed_at-interval '24 hours' then
    raise exception 'INVALID_OR_EXPIRED_PLAY';
  end if;
  catches := coalesce(play.poseidon_catches,'[]'::jsonb);
  stage := jsonb_array_length(catches)+1;
  if stage>3 or pending->'stage' is distinct from to_jsonb(stage)
     or payload->'poseidonStage' is distinct from to_jsonb(stage)
     or (stage=1 and (current_id<>root_id or play.species is distinct from pending->>'name'
         or play.weight_kg is distinct from (pending->>'kg')::numeric
         or play.length_cm is distinct from (pending->>'cm')::integer
         or play.score is distinct from (pending->>'score')::integer))
     or (stage>1 and (catches->(-1)->>'nextPlayId' is distinct from current_id::text
         or catches->0->>'hero' is distinct from pending->>'hero'))
     or exists(select from jsonb_array_elements(catches) as f(item) where f.item->>'name'=pending->>'name') then
    raise exception 'INVALID_OR_EXPIRED_PLAY';
  end if;
  if stage<3 then
    next_id := (payload->>'nextPlayId')::uuid;
    queued := body->'trips'->(next_id::text);
    if next_id is null or next_id in (current_id,root_id)
       or original->'trips' ? next_id::text
       or exists(select from public.baba_game_plays_v3 g where g.id=next_id)
       or exists(select from public.baba_rpg_receipts r
                 where r.member_id=m and r.action='saveCatch' and r.request_id=next_id)
       or queued->>'loc' is distinct from 'poseidonSea' or queued->'stage' is distinct from to_jsonb(stage+1)
       or queued->>'hero' is distinct from pending->>'hero'
       or queued is distinct from ((pending->'nextFight') || jsonb_build_object('poseidonPlayId',root_id))
       or payload->'nextFight' is distinct from (queued-'nextFight')
       or payload->>'poseidonComplete'='true' then
      raise exception 'INVALID_OR_EXPIRED_PLAY';
    end if;
  elsif payload ? 'nextPlayId' or payload ? 'nextFight' or pending ? 'nextFight'
        or payload->'poseidonComplete' is distinct from 'true'::jsonb
        or body->'crew'->(pending->>'hero')->'poseidonEncountered' is distinct from 'true'::jsonb then
    raise exception 'INVALID_OR_EXPIRED_PLAY';
  end if;

  -- Obtain measurements and grade exclusively from the locked trip.
  catches := catches || jsonb_build_array(jsonb_build_object(
    'name',pending->'name','kg',pending->'kg','cm',pending->'cm','price',pending->'price',
    'score',pending->'score','hero',pending->'hero','champion',pending->'champion',
    'mega',coalesce(pending->'mega','false'::jsonb),'landedAt',landed_at,'nextPlayId',next_id));
  update public.baba_game_plays_v3 g set caught_at=coalesce(g.caught_at,landed_at),poseidon_catches=catches
    where g.id=root_id and g.member_id=m;
  update public.baba_rpg_profiles p set revision=actual+1,state=body
    where p.member_id=m and p.revision=actual;
  if not found then raise exception 'RPG_CONFLICT'; end if;
  insert into public.baba_rpg_receipts(member_id,action,request_id,result)
    values(m,'saveCatch',current_id,payload);
  -- Stage one has the ordinary start/land trigger. Follow-up tickets have
  -- unique receipt IDs, but no start row and no additional quota charge.
  if stage>1 and payload->'announce'='true'::jsonb and pending->>'drop' is not null then
    insert into public.baba_rpg_treasure_news(play_id,nickname,item_id,found_at)
      values(current_id,play.nickname,pending->>'drop',landed_at) on conflict(play_id) do nothing;
  end if;
  return payload;
end $land$;
revoke all on function public.baba_poseidon_land(text,bigint,jsonb,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.baba_poseidon_land(text,bigint,jsonb,uuid,jsonb) to service_role;
