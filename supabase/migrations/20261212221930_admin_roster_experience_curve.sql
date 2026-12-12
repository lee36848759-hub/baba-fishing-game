create or replace view public.baba_admin_game_roster with (security_invoker=true) as
select n.member_id, n.nickname, p.state->>'active' as active,
       coalesce((select jsonb_object_agg(h.key,coalesce(h.value->'xp','0'::jsonb))
                 from jsonb_each(p.state->'crew') h),'{}'::jsonb) as experience,
       coalesce((p.state->>'pendingCoins')::bigint,0) +
       coalesce((select sum((h.value->>'coins')::bigint) from jsonb_each(p.state->'crew') h),0) as coins,
       coalesce((p.state->>'xpCurveVersion')::int,1) as xp_curve_version
from public.baba_rpg_member_names n
left join public.baba_rpg_profiles p using(member_id);
revoke all on public.baba_admin_game_roster from public,anon,authenticated;
grant select on public.baba_admin_game_roster to service_role;
