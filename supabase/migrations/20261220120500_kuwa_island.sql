-- The minigame spends a ticket. The catch is a real fishing record but costs
-- only one seed jig. Keep attempts out of the fishing journal and rankings.
set local lock_timeout = '4s';

-- Use the same private schema as the other non-cast quota charges.
create table if not exists baba_raid.kuwa_attempts (
  member_id text not null,
  request_id uuid not null,
  charged_at timestamptz not null,
  primary key (member_id, request_id)
);
alter table baba_raid.kuwa_attempts enable row level security;
revoke all on baba_raid.kuwa_attempts from public, anon, authenticated;
grant select, insert on baba_raid.kuwa_attempts to service_role;
create index if not exists kuwa_attempts_quota_idx on baba_raid.kuwa_attempts(member_id, charged_at);

-- Preserve the reset window, administrator grants, cup matches and free casts.
-- Fail closed if the installed functions no longer match these extension points.
do $quota$
declare
  source_sql text;
  previous_gate constant text := 'and not p.bungman_free';
  new_gate constant text := $gate$and not p.bungman_free and p.location <> 'kuwaIsland'
  ) + (
    select count(*)::integer from baba_raid.kuwa_attempts a
    where a.member_id=p_member
      and a.charged_at>=greatest(q.starts_at,coalesce(q.reset_at,q.starts_at))
      and a.charged_at<=p_at$gate$;
  old_start constant text := 'if not p_free and v_used >= v_limit';
  new_start constant text := $gate$if not p_free and p_location <> 'kuwaIsland' and v_used >= v_limit$gate$;
  old_count constant text := 'if not p_free then v_used := v_used + 1;';
  new_count constant text := $gate$if not p_free and p_location <> 'kuwaIsland' then v_used := v_used + 1;$gate$;
begin
  source_sql := pg_get_functiondef('public.baba_v335_quota(text,timestamptz)'::regprocedure);
  if strpos(source_sql,new_gate)=0 then
    if cardinality(string_to_array(source_sql,previous_gate)) <> 2
       or strpos(source_sql,'baba_raid.kuwa_attempts')>0 then
      raise exception 'Unexpected quota calculation';
    end if;
    execute replace(source_sql,previous_gate,new_gate);
  end if;
  source_sql := pg_get_functiondef('public.baba_rpg_start_with_quota(uuid,text,text,text,text,numeric,integer,integer,boolean)'::regprocedure);
  if strpos(source_sql,new_start)=0 or strpos(source_sql,new_count)=0 then
    if cardinality(string_to_array(source_sql,old_start)) <> 2
       or cardinality(string_to_array(source_sql,old_count)) <> 2 then
      raise exception 'Unexpected fishing quota gate';
    end if;
    execute replace(replace(source_sql,old_start,new_start),old_count,new_count);
  end if;
end;
$quota$;

-- The edge function supplies the validated state (including daily stamina)
-- and random pattern. Charge and record the attempt in the same transaction
-- as the original RPG profile/receipt write, even if no finish is submitted.
create or replace function public.baba_kuwa_start(
  m text,n text,rev bigint,body jsonb,id uuid,payload jsonb
) returns jsonb language plpgsql security invoker set search_path = pg_catalog
as $start$
declare
  stamp timestamptz;
  used integer;
  maximum bigint;
  receipt jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended(m,311));
  select r.result into receipt from public.baba_rpg_receipts r
    where r.member_id=m and r.action='rpg' and r.request_id=id;
  if found then return receipt; end if;
  -- Same lock order as ordinary casts and Cup matches.
  perform pg_advisory_xact_lock_shared(419882,335);
  perform pg_advisory_xact_lock(hashtextextended(m,3));
  stamp := clock_timestamp();
  select q.used into strict used from public.baba_v335_quota(m,stamp) q;
  maximum := public.baba_rpg_daily_limit(m,stamp);
  if used >= maximum then raise exception 'DAILY_LIMIT_REACHED'; end if;
  receipt := public.baba_rpg_commit(m,n,rev,body,'rpg',id,payload);
  insert into baba_raid.kuwa_attempts(member_id,request_id,charged_at) values(m,id,stamp);
  receipt := receipt || jsonb_build_object(
    'remaining',maximum-used-1,'dailyLimit',maximum,'limit',20,'stamina',body->'stamina');
  -- Match the edge receipt fast path on a network retry.
  update public.baba_rpg_receipts r set result=receipt
    where r.member_id=m and r.action='rpg' and r.request_id=id;
  return receipt;
end
$start$;
revoke all on function public.baba_kuwa_start(text,text,bigint,jsonb,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.baba_kuwa_start(text,text,bigint,jsonb,uuid,jsonb) to service_role;

-- The journal, master records and first-completion ranks use baba_catalog and
-- baba_landed_fish. The latter already includes both ordinary and paired fish.
do $island$
declare
  roster constant text[] := array[
    '봄노을참돔', '물결비단고등어', '금눈나비고기', '별꽃매가오리', '오색점자바리',
    '봄바람날치', '쿠와깃대돔', '자개천사고기', '연잎양쥐돔', '산딸기쥐치',
    '꽃잎제비활치', '여명반달돔', '귤꽃흰동가리', '라일락자리돔', '햇무리줄돔',
    '진달래놀래기', '청옥혹돔', '무지갯결앵무고기', '채운전갱이', '금빛잎방어',
    '흰물보라부시리', '은물살삼치', '구슬비정어리', '꽃그늘감성돔', '보석띠돌돔',
    '물빛벵에돔', '매화옥돔', '꿀빛금눈돔', '푸른꽃그루퍼', '황금씨다금바리',
    '새벽종능성어', '홍매붉바리', '물안개농어', '달빛민어', '금실촉수',
    '유채꽃성대', '단풍깃쏠배감펭', '별구슬가시복', '유리거북복', '금모래넙치',
    '꽃비가자미', '자수정곰치', '비단띠장어', '물수정산갈치', '바늘빛학공치',
    '바람비늘만새기', '산호물결가다랑어', '은하수참다랑어', '풍차돛새치', '꽃구름쥐가오리'
  ];
  previous_catalog text;
  location_check text;
  source_sql text;
  old_filter constant text := $old$'orcaTooth','whaleWing')$old$;
  new_filter constant text := $new$'orcaTooth','whaleWing','kuwaTreasure')$new$;
begin
  if not exists (select from public.baba_catalog where location='kuwaIsland') then
    previous_catalog := rtrim(pg_get_viewdef('public.baba_catalog'::regclass,false),E'; \t\r\n');
    execute format(
      'create or replace view public.baba_catalog with (security_invoker=true) as
       %s union all select ''kuwaIsland''::text, unnest(%L::text[])',
       previous_catalog, roster);
  end if;
  if (select count(*) from public.baba_catalog where location='kuwaIsland') <> 50
     or (select count(distinct species) from public.baba_catalog where location='kuwaIsland') <> 50
     or exists (select unnest(roster) except select species from public.baba_catalog where location='kuwaIsland') then
    raise exception 'Inconsistent Kuwa Island catalog';
  end if;

  source_sql := pg_get_functiondef('public.baba_kingdom_news()'::regprocedure);
  if strpos(source_sql,new_filter)=0 then
    if cardinality(string_to_array(source_sql,old_filter)) <> 2 then
      raise exception 'Unexpected treasure news filter';
    end if;
    execute replace(source_sql,old_filter,new_filter);
  end if;

  select pg_get_expr(conbin,conrelid) into strict location_check from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass
      and conname='baba_game_plays_v3_location_check' and contype='c';
  if strpos(location_check,quote_literal('kuwaIsland'))=0 then
    execute format(
      'alter table public.baba_game_plays_v3
       drop constraint baba_game_plays_v3_location_check,
       add constraint baba_game_plays_v3_location_check check ((%s) or location=''kuwaIsland'')',
       location_check);
  end if;
end;
$island$;

