create table public.baba_dice_daily (
 member_id text not null, play_day date not null, rounds integer not null check(rounds between 1 and 10),
 primary key(member_id,play_day)
);
alter table public.baba_dice_daily enable row level security;
revoke all on public.baba_dice_daily from public,anon,authenticated;
grant select,insert,update on public.baba_dice_daily to service_role;
lock table public.baba_rpg_receipts in share row exclusive mode;
-- All existing dice receipts on rollout day were generated that day, when 777 opened.
insert into public.baba_dice_daily
 select member_id,date '2026-12-03',least(count(*),10)::integer from public.baba_rpg_receipts
 where action='port' and result ? 'face' and (now() at time zone 'Asia/Seoul')::date=date '2026-12-03'
 group by member_id;
create or replace function public.baba_port_commit(m text,n text,rev bigint,body jsonb,id uuid,kind text,quantity bigint,trade_day date,payload jsonb)
returns jsonb language plpgsql set search_path to public,pg_temp as $$
declare previous jsonb; win bigint; used integer;
begin
 perform pg_advisory_xact_lock(hashtextextended(m,311));
 select result into previous from baba_rpg_receipts where member_id=m and action='port' and request_id=id;
 if found then return previous;end if;
 if trade_day<>(clock_timestamp() at time zone 'Asia/Seoul')::date then raise exception 'RESET_DAY_CHANGED';end if;
 if kind='dice' then
  insert into baba_dice_daily(member_id,play_day,rounds) values(m,trade_day,1)
  on conflict(member_id,play_day) do update set rounds=baba_dice_daily.rounds+1 where baba_dice_daily.rounds<10
  returning rounds into used;
  if not found then raise exception 'DICE_DAILY_LIMIT';end if;
  payload=payload||jsonb_build_object('diceCount',used,'diceDay',trade_day);
 end if;
 perform baba_rpg_commit(m,n,rev,body,'port',id,'{}'::jsonb);
 if kind='tickets' then
  if quantity not between 1 and 10 then raise exception 'INVALID_REQUEST';end if;
  perform baba_rpg_member_quota(m,n);
  perform baba_rpg_member_grant(m,id,m,trade_day,quantity::int,0);
 elsif kind='dice' then win=(payload->>'prize')::bigint-quantity;
 elsif kind='lottery' then select max(value::bigint) into win from jsonb_array_elements_text(payload->'tickets');
 end if;
 if win>=1000 then insert into baba_port_news(request_id,nickname,game,amount) values(id,n,kind,win);end if;
 update baba_rpg_receipts set result=payload where member_id=m and action='port' and request_id=id;
 return payload;
end $$;
