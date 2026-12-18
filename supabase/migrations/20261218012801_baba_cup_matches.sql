-- Lobby-only snapshot. Reading it cannot join, refresh a seat, spend a trip
-- or run the settlement path. In-match activity is not collected.
create function public.baba_cup_matches(p_member text)
returns jsonb language sql stable security invoker set search_path='' as $matches$
 with clock as (
  select floor(extract(epoch from statement_timestamp())*1000)::bigint as ms
 ), live as (
  select c.id,c.kind,c.created_ms,c.start_ms,c.end_ms,clock.ms,
   case when c.start_ms is null then 'waiting'
        when clock.ms<c.start_ms then 'starting'
        when clock.ms<c.end_ms then 'playing' else 'settling' end as phase
  from baba_raid.contests c cross join clock
  where not c.paid and (c.start_ms is null or c.close_ms>clock.ms)
 ), lineups as (
  select l.id,l.kind,l.created_ms,l.start_ms,l.end_ms,l.phase,
   bool_or(p.member_id=p_member and not p.forfeited) as own_match,
   jsonb_agg(jsonb_build_object('seat',p.seat,'name',p.nickname,'mine',p.member_id=p_member,
    'state',case when p.forfeited then 'forfeit' when p.tick>0 then 'submitted' else l.phase end)
    order by p.seat) as players
  from live l join baba_raid.contest_players p on p.room_id=l.id
  where l.start_ms is not null or (not p.forfeited and p.seen_ms>=l.ms-30000)
  group by l.id,l.kind,l.created_ms,l.start_ms,l.end_ms,l.phase
 )
 select jsonb_build_object('now',(select ms from clock),'rooms',
  coalesce(jsonb_agg(jsonb_build_object('mode',kind,'state',phase,'start',start_ms,'end',end_ms,'players',players)
   order by own_match desc,start_ms nulls last,created_ms,id),'[]'::jsonb))
 from lineups;
$matches$;
revoke all on function public.baba_cup_matches(text) from public,anon,authenticated;
grant execute on function public.baba_cup_matches(text) to service_role;
