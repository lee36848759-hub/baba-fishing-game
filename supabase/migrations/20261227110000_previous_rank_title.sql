-- The Edge Function passes only the member from its verified game session.
-- Never expose the prize ledger or accept a browser-supplied month.
create or replace function public.baba_previous_rank_title(p_member_id text)
returns jsonb
language sql stable security definer
set search_path = ''
as $title$
  with previous as (
    select (date_trunc('month', statement_timestamp() at time zone 'Asia/Seoul')
              - interval '1 month')::date as month_start
  )
  select jsonb_build_object(
    'month', to_char(m.month_start, 'YYYY-MM'),
    'place', coalesce((
      select p.place from public.baba_rank_prizes p
      where p.month_start = m.month_start and p.member_id = p_member_id
        and p.place between 1 and 5
      order by p.place limit 1
    ), 0)
  ) from previous m
$title$;
revoke all on function public.baba_previous_rank_title(text) from public, anon, authenticated;
grant execute on function public.baba_previous_rank_title(text) to service_role;
