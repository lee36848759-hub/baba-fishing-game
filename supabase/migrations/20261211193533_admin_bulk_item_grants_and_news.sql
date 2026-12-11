alter table public.baba_rpg_member_grants
  add column item_quantity integer not null default 1 check (item_quantity > 0),
  add column publish_news boolean not null default true,
  add column news_message text check (char_length(news_message) <= 200);

alter table public.baba_rpg_treasure_news
  add column quantity integer not null default 1 check (quantity > 0),
  add column news_message text check (char_length(news_message) <= 200);

create function public.baba_rpg_member_grant_v3(
 p_admin text, p_request uuid, p_member text, p_day date, p_trips integer, p_coins integer,
 p_item text, p_quantity integer, p_publish_news boolean, p_news_message text
) returns void language plpgsql security invoker set search_path to public, pg_temp
as $function$
declare prior baba_rpg_member_grants; s jsonb; dest text[]; bag jsonb; nick text;
begin
 if p_quantity is null or p_quantity<1 or p_publish_news is null or char_length(p_news_message)>200
    or (p_news_message is not null and not p_publish_news)
    or (p_item is null and (p_quantity<>1 or not p_publish_news or p_news_message is not null)) then
  raise exception 'INVALID_REQUEST';
 end if;
 perform pg_advisory_xact_lock_shared(419882,335);
 perform pg_advisory_xact_lock(hashtextextended(p_member,311));
 insert into baba_rpg_member_grants(request_id,admin_id,member_id,grant_day,trips,coins,item_id,item_quantity,publish_news,news_message)
 values(p_request,p_admin,p_member,p_day,p_trips,p_coins,p_item,p_quantity,p_publish_news,p_news_message) on conflict(request_id) do nothing;
 if not found then
  select * into strict prior from baba_rpg_member_grants where request_id=p_request;
  if (prior.admin_id,prior.member_id,prior.grant_day,prior.trips,prior.coins,prior.item_id,prior.item_quantity,prior.publish_news,prior.news_message)
     is distinct from (p_admin,p_member,p_day,p_trips,p_coins,p_item,p_quantity,p_publish_news,p_news_message) then raise exception 'INVALID_REQUEST'; end if;
  return;
 end if;
 if p_day<>(clock_timestamp() at time zone 'Asia/Seoul')::date then raise exception 'RESET_DAY_CHANGED'; end if;
 if p_coins=0 and p_item is null then return; end if;
 insert into baba_rpg_profiles(member_id,revision,state) values(p_member,0,'{"active":null,"crew":{},"trips":{},"day":"","used":0}') on conflict do nothing;
 select state into strict s from baba_rpg_profiles where member_id=p_member for update;
 if p_coins>0 then
  dest=case when s->>'active' is null then array['pendingCoins'] else array['crew',s->>'active','coins'] end;
  s=jsonb_set(s,dest,to_jsonb(coalesce((s #>> dest)::bigint,0)+p_coins));
 end if;
 if p_item is not null then
  dest=case when s->>'active' is null then array['pendingBag'] else array['crew',s->>'active','bag'] end;
  bag=coalesce(s #> dest,'{}'::jsonb);
  s=jsonb_set(s,dest,jsonb_set(bag,array[p_item],to_jsonb(coalesce((bag->>p_item)::bigint,0)+p_quantity)));
  if p_publish_news then
   select nickname into strict nick from baba_rpg_member_names where member_id=p_member;
   insert into baba_rpg_treasure_news(play_id,nickname,item_id,found_at,quantity,news_message)
   values(p_request,nick,p_item,clock_timestamp(),p_quantity,p_news_message);
  end if;
 end if;
 update baba_rpg_profiles set state=s,revision=revision+1 where member_id=p_member;
end;
$function$;

revoke all on function public.baba_rpg_member_grant_v3(text,uuid,text,date,integer,integer,text,integer,boolean,text)
 from public, anon, authenticated;
grant execute on function public.baba_rpg_member_grant_v3(text,uuid,text,date,integer,integer,text,integer,boolean,text)
 to service_role;

create or replace function public.baba_rpg_member_grant_v2(
 p_admin text, p_request uuid, p_member text, p_day date, p_trips integer, p_coins integer, p_item text
) returns void language sql security invoker set search_path to public, pg_temp
as $function$
 select public.baba_rpg_member_grant_v3(p_admin,p_request,p_member,p_day,p_trips,p_coins,p_item,1,true,null);
$function$;
