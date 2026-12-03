create table public.baba_port_news (
 request_id uuid primary key, nickname text not null, game text not null, amount bigint not null,
 created_at timestamptz not null default clock_timestamp()
);
alter table public.baba_port_news enable row level security;
revoke all on public.baba_port_news from public,anon,authenticated;
grant select,insert on public.baba_port_news to service_role;
create index baba_port_news_recent on public.baba_port_news(created_at desc);
create function public.baba_port_commit(m text,n text,rev bigint,body jsonb,id uuid,kind text,quantity bigint,trade_day date,payload jsonb)
returns jsonb language plpgsql set search_path to public,pg_temp as $$
declare previous jsonb; win bigint;
begin
 perform pg_advisory_xact_lock(hashtextextended(m,311));
 select result into previous from baba_rpg_receipts where member_id=m and action='port' and request_id=id;
 if found then return previous;end if;
 if trade_day<>(clock_timestamp() at time zone 'Asia/Seoul')::date then raise exception 'RESET_DAY_CHANGED';end if;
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
revoke all on function public.baba_port_commit(text,text,bigint,jsonb,uuid,text,bigint,date,jsonb) from public,anon,authenticated;
grant execute on function public.baba_port_commit(text,text,bigint,jsonb,uuid,text,bigint,date,jsonb) to service_role;
