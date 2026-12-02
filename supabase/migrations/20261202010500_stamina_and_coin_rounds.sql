CREATE OR REPLACE FUNCTION public.baba_v3_start(p_id uuid, p_member text, p_nick text, p_location text, p_fish text, p_kg numeric, p_cm integer, p_score integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_play baba_game_plays_v3;
  v_used int;
  v_generation bigint;
  v_at timestamptz;
begin
  -- Starts can run together. A global reset takes the exclusive form of this lock.
  perform pg_advisory_xact_lock_shared(419882, 335);
  perform pg_advisory_xact_lock(hashtextextended(p_member, 3));
  v_at := clock_timestamp();
  select q.used, q.generation into v_used, v_generation from baba_v335_quota(p_member, v_at) q;
  select * into v_play from baba_game_plays_v3 where id = p_id;
  if found then
    if v_play.member_id <> p_member or v_play.location <> p_location or v_play.caught_at is not null
        or v_play.started_at < v_at - interval '15 minutes' then raise exception 'INVALID_PLAY'; end if;
  else
    if v_used >= 20 and coalesce(current_setting('baba.stamina_validated',true),'') <> 'yes' then raise exception 'DAILY_LIMIT_REACHED'; end if;
    insert into baba_game_plays_v3
      (id, member_id, nickname, location, species, weight_kg, length_cm, score, started_at, quota_generation)
    values
      (p_id, p_member, p_nick, p_location, p_fish, p_kg, p_cm, round(p_kg::numeric(8,2)*100)::int + 10*p_cm, v_at, v_generation)
    returning * into v_play;
    v_used := v_used + 1;
  end if;
  return jsonb_build_object('playId', v_play.id, 'remaining', greatest(0, 20 - v_used), 'limit', 20,
    'catch', jsonb_build_object('name', v_play.species, 'kg', v_play.weight_kg, 'cm', v_play.length_cm, 'score', v_play.score));
end $function$
;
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
  if payload ? 'remaining' then perform set_config('baba.stamina_validated','yes',true); end if;
  base=baba_v3_start(id,m,n,f->>'loc',f->>'name',(f->>'kg')::numeric,(f->>'cm')::integer,(f->>'score')::integer);
  perform set_config('baba.stamina_validated','',true);
  base=base||payload;
 elsif op='saveCatch' then
  if not baba_v3_land(m,id) then raise exception 'INVALID_OR_EXPIRED_PLAY'; end if;
 end if;
 insert into baba_rpg_profiles values(m,rev+1,body) on conflict(member_id) do update set revision=excluded.revision,state=excluded.state;
 insert into baba_rpg_receipts values(m,op,id,base);
 return base;
end;$function$
;
create or replace function public.baba_stamina_quota(m text) returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select jsonb_build_object('used',q.used,'generation',q.generation)
 from baba_v335_quota(m,statement_timestamp()) q
$$;
revoke all on function public.baba_stamina_quota(text) from public, anon, authenticated;
grant execute on function public.baba_stamina_quota(text) to service_role;
create table if not exists public.baba_rpg_coin_rounds(id uuid primary key, admin text not null, accounts integer not null default 0);
alter table public.baba_rpg_coin_rounds enable row level security;
revoke all on public.baba_rpg_coin_rounds from public, anon, authenticated;
create or replace function public.baba_rpg_pay_coins(admin_id text, request_id uuid) returns integer
language plpgsql set search_path=public,pg_temp as $$
declare profile record; paid integer:=0; coin_path text[];
begin
 perform pg_advisory_xact_lock(419882,1000);
 insert into baba_rpg_coin_rounds(id,admin) values(request_id,admin_id) on conflict do nothing;
 if not found then return (select accounts from baba_rpg_coin_rounds where id=request_id); end if;
 for profile in select member_id from baba_rpg_profiles order by member_id loop
  perform pg_advisory_xact_lock(hashtextextended(profile.member_id,311));
  select array['crew',state->>'active','coins'] into coin_path from baba_rpg_profiles where member_id=profile.member_id;
  if coin_path[2] is null then
   update baba_rpg_profiles set state=jsonb_set(state,'{pendingCoins}',to_jsonb(coalesce((state->>'pendingCoins')::bigint,0)+1000)),revision=revision+1 where member_id=profile.member_id;
   if found then paid:=paid+1; end if;
  else
   update baba_rpg_profiles set state=jsonb_set(state,coin_path,to_jsonb((state #>> coin_path)::bigint+1000)),revision=revision+1
   where member_id=profile.member_id and state #> coin_path is not null;
   if found then paid:=paid+1; end if;
  end if;
 end loop;
 update baba_rpg_coin_rounds set accounts=paid where id=request_id;
 return paid;
end $$;
revoke all on function public.baba_rpg_pay_coins(text,uuid) from public, anon, authenticated;
grant execute on function public.baba_rpg_pay_coins(text,uuid) to service_role;