-- The server replay counts 20 active ticks per second. Old batches contain
-- only score-sorted fish and a settlement timestamp, not their landing times.
set local lock_timeout = '4s';
alter table public.baba_game_plays_v3
  add column dark_six_ticks smallint,
  add constraint baba_dark_six_valid check (
    dark_six_ticks is null or (
      location = 'darkSea' and caught_at is not null and dark_catches is not null
      and jsonb_array_length(dark_catches) >= 6 and dark_six_ticks between 1 and 2400
    )
  );

create index baba_dark_personal_time_idx on public.baba_game_plays_v3
  (member_id, dark_six_ticks, caught_at, id) where dark_six_ticks is not null;

-- Preserve all quota, elapsed-time, ownership and idempotency checks. Attach
-- the duration in the very same update that lands the verified catch batch.
-- During rollout an old handler may still settle without a recorded time.
do $migration$
declare
  definition text := pg_get_functiondef('public.baba_dark_finish(text,bigint,jsonb,uuid,jsonb)'::regprocedure);
  old_validation text := $old$  if won then$old$;
  new_validation text := $new$  if payload ? 'sixTicks' and (
       not won or abandoned or landed < 6 or pending #>> '{dark,v}' is distinct from '2'
       or jsonb_typeof(payload->'sixTicks') is distinct from 'number'
       or (payload->>'sixTicks') !~ '^[1-9][0-9]{0,3}$'
       or (payload->>'sixTicks')::numeric > 2400) then
    raise exception 'INVALID_DARK_RESULT';
  end if;
  if won then$new$;
  old_write text := 'caught_at=at_time,dark_catches=fish';
  new_write text := $new$caught_at=at_time,dark_catches=fish,dark_six_ticks=(payload->>'sixTicks')::smallint$new$;
begin
  if cardinality(string_to_array(definition,old_validation)) <> 2
     or cardinality(string_to_array(definition,old_write)) <> 2 then
    raise exception 'Unexpected dark fishing settlement definition';
  end if;
  execute replace(replace(definition,old_validation,new_validation),old_write,new_write);
end
$migration$;

-- Keep the existing master rankings independent. One best trip per member,
-- earlier verified settlement wins a tie, and UUID makes exact ties stable.
create function public.baba_journal_with_dark_times(p_member text)
returns jsonb language sql stable security invoker set search_path = '' as $journal$
  with best as (
    select distinct on (member_id) member_id, dark_six_ticks as ticks, caught_at, id, nickname
    from public.baba_game_plays_v3
    where dark_six_ticks is not null and location = 'darkSea' and caught_at is not null
    order by member_id, dark_six_ticks, caught_at, id
  ), ranked as (
    select member_id, nickname, ticks, row_number() over(order by ticks,caught_at,id) as place
    from best
  )
  select public.baba_journal(p_member) || jsonb_build_object('darkSix',jsonb_build_object(
    'top',coalesce((
      select jsonb_agg(jsonb_build_object(
        'place',r.place,'ticks',r.ticks,
        'nickname',coalesce(nullif(n.nickname,''),nullif(r.nickname,''),'회원')
      ) order by r.place)
      from ranked r left join public.baba_rpg_member_names n on n.member_id=r.member_id
      where r.place<=10
    ),'[]'::jsonb),
    'mine',(select jsonb_build_object('place',place,'ticks',ticks) from ranked where member_id=p_member)
  ));
$journal$;
revoke all on function public.baba_journal_with_dark_times(text) from public,anon,authenticated;
grant execute on function public.baba_journal_with_dark_times(text) to service_role;
