-- A batch has one play ID even if several different items were found.
-- Only the successful server receipt may publish gear. Exclude scales.
set local lock_timeout = '4s';
create or replace function public.baba_dark_treasure_news()
returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
  insert into public.baba_rpg_treasure_news(play_id,nickname,item_id,found_at)
  select md5(new.request_id::text||'/dark/'||d.item)::uuid,p.nickname,d.item,p.caught_at
    from public.baba_game_plays_v3 p
    cross join lateral jsonb_array_elements_text(new.result->'darkDrops') as d(item)
   where p.id=new.request_id and p.member_id=new.member_id
     and p.location='darkSea' and p.caught_at is not null
     and d.item in ('eclipseRing','predatorNecklace','fullMoonJig')
  on conflict(play_id) do nothing;
  return new;
end $fn$;
revoke all on function public.baba_dark_treasure_news() from public,anon,authenticated;
grant execute on function public.baba_dark_treasure_news() to service_role;

create trigger baba_dark_news_on_finish after insert on public.baba_rpg_receipts
for each row when (new.action='darkFinish' and new.result->>'completed'='true'
  and jsonb_typeof(new.result->'darkDrops')='array' and new.result->'darkDrops'<>'[]'::jsonb)
execute function public.baba_dark_treasure_news();
