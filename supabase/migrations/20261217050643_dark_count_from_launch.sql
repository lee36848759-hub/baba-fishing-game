-- Count records from the first release of the catch-count leaderboard
-- (2026-12-17 14:02:14 KST). Leave six-fish times and the journal intact.
set local lock_timeout = '4s';
create or replace function public.baba_journal_with_dark_times(p_member text)
returns jsonb language sql stable security invoker set search_path = '' as $journal$
  with best as (
    select distinct on (member_id) member_id, dark_six_ticks as ticks, caught_at, id, nickname
    from public.baba_game_plays_v3
    where dark_six_ticks is not null and location = 'darkSea' and caught_at is not null
    order by member_id, dark_six_ticks, caught_at, id
  ), ranked as (
    select member_id, nickname, ticks, row_number() over(order by ticks,caught_at,id) as place
    from best
  ), count_best as (
    select distinct on (member_id) member_id, jsonb_array_length(dark_catches) as fish_count,
           caught_at, id, nickname
    from public.baba_game_plays_v3
    where location = 'darkSea' and caught_at is not null and dark_catches is not null
      and caught_at >= timestamptz '2026-12-17 05:02:14+00'
    order by member_id, fish_count desc, caught_at, id
  ), count_ranked as (
    select member_id, nickname, fish_count,
           row_number() over(order by fish_count desc,caught_at,id) as place
    from count_best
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
  ),'darkCount',jsonb_build_object(
    'top',coalesce((
      select jsonb_agg(jsonb_build_object(
        'place',r.place,'count',r.fish_count,
        'nickname',coalesce(nullif(n.nickname,''),nullif(r.nickname,''),'회원')
      ) order by r.place)
      from count_ranked r left join public.baba_rpg_member_names n on n.member_id=r.member_id
      where r.place<=10
    ),'[]'::jsonb),
    'mine',(select jsonb_build_object('place',place,'count',fish_count) from count_ranked where member_id=p_member)
  ));
$journal$;
revoke all on function public.baba_journal_with_dark_times(text) from public,anon,authenticated;
grant execute on function public.baba_journal_with_dark_times(text) to service_role;
