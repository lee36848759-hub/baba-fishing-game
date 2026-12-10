-- Purchase requests escrow the full bundle price. Keep them out of the legacy sale table.
create table public.baba_market_buy_requests (
 id uuid primary key default gen_random_uuid(),
 buyer text not null, buyer_name text not null, item text not null,
 qty bigint not null check(qty between 1 and 9007199254740991),
 price bigint not null check(price between 1 and 9007199254740991),
 created_at timestamptz not null default clock_timestamp()
);
create index baba_market_buy_requests_recent on public.baba_market_buy_requests(created_at desc,id desc);
create table public.baba_market_buy_notices (
 listing_id uuid primary key, buyer text not null, seller_name text not null,
 item text not null, qty bigint not null, price bigint not null,
 sold_at timestamptz not null default clock_timestamp()
);
create index baba_market_buy_notices_inbox on public.baba_market_buy_notices(buyer,sold_at,listing_id);
alter table public.baba_market_buy_requests enable row level security;
alter table public.baba_market_buy_notices enable row level security;
revoke all on public.baba_market_buy_requests, public.baba_market_buy_notices from public,anon,authenticated,service_role;
grant select,insert,delete on public.baba_market_buy_requests,public.baba_market_buy_notices to service_role;
grant update(id) on public.baba_market_buy_requests to service_role;

-- Filter in SQL before taking a page. Only the edge function supplies the item groups.
create or replace function public.baba_market_board(m text, board text, category text, accessory_keys text[], misc_keys text[], skip_rows integer)
returns jsonb language sql stable security invoker set search_path=public,pg_temp as $board$
 with visible as (
  select id,item,qty,price,created_at,seller=m as mine,seller_name,recipient_name,durability,null::text buyer_name
  from public.baba_market_listings
  where board='sale' and (recipient is null or recipient=m or seller=m)
  union all
  select id,item,qty,price,created_at,buyer=m,null::text,null::text,null::jsonb,buyer_name
  from public.baba_market_buy_requests where board='request'
 ), page as materialized (
  select * from visible
  where category='all' or category=case when item=any(accessory_keys) then 'acc'
   when item=any(misc_keys) then 'etc' else 'gear' end
  order by created_at desc,id desc limit 51 offset greatest(0,skip_rows)
 ), shown as (select * from page order by created_at desc,id desc limit 50)
 select jsonb_build_object('hasMore',(select count(*)>50 from page),'listings',
  coalesce((select jsonb_agg(jsonb_build_object('id',id,'item',item,'qty',qty,'price',price,'mine',mine) ||
   case when board='sale' then jsonb_build_object('durability',durability,'seller',seller_name,'target',recipient_name)
        else jsonb_build_object('buyer',buyer_name) end order by created_at desc,id desc) from shown),'[]'::jsonb))
$board$;
revoke all on function public.baba_market_board(text,text,text,text[],text[],integer) from public,anon,authenticated;
grant execute on function public.baba_market_board(text,text,text,text[],text[],integer) to service_role;

create or replace function public.baba_market_request_trade(
 m text, n text, rev bigint, body jsonb, op text, rid uuid, request_key uuid, item_key text, match_key text, num bigint, cost bigint
) returns void language plpgsql security invoker set search_path=public,pg_temp as $trade$
declare
 req public.baba_market_buy_requests%rowtype;
 profile public.baba_rpg_profiles%rowtype;
 receiving public.baba_rpg_profiles%rowtype;
 owner_id text; person text; hero text; receiver text;
 c jsonb; bag jsonb; destination jsonb;
 wallet bigint; owned bigint; equipped bigint; damaged bigint; existing bigint;
 max_integer constant bigint:=9007199254740991;
begin
 if m is null or n is null or rid is null or op is null or op not in ('request','fulfill','withdraw') then
  raise exception '거래 요청을 확인해 주세요.';
 end if;
 if op<>'request' then
  select buyer into owner_id from public.baba_market_buy_requests where id=request_key;
 end if;
 for person in select distinct u from unnest(array[m,owner_id]) u where u is not null order by u
 loop perform pg_advisory_xact_lock(hashtextextended(person,311)); end loop;
 -- An acknowledgement can be lost after the row is consumed.
 if exists(select 1 from public.baba_rpg_receipts where member_id=m and action='market:'||op and request_id=rid) then return; end if;
 if op<>'request' then
  select * into req from public.baba_market_buy_requests where id=request_key for update;
  if not found or req.buyer is distinct from owner_id then raise exception '이미 완료되거나 취소된 구매 요청입니다.'; end if;
  if op='withdraw' and req.buyer<>m then raise exception '본인의 구매 요청만 취소할 수 있습니다.'; end if;
  if op='fulfill' and req.buyer=m then raise exception '본인의 구매 요청에는 판매할 수 없습니다.'; end if;
 end if;
 select * into profile from public.baba_rpg_profiles where member_id=m for update;
 if not found or profile.revision is distinct from rev then raise exception 'RPG_CONFLICT'; end if;
 hero=body->>'active'; c=body#>array['crew',hero];
 if hero is null or jsonb_typeof(c) is distinct from 'object' or hero is distinct from profile.state->>'active' then
  raise exception '먼저 캐릭터를 선택해 주세요.';
 end if;
 wallet=coalesce((c->>'coins')::bigint,0);
 if op='request' then
  if coalesce(num,0) not between 1 and max_integer or coalesce(cost,0) not between 1 and max_integer
    or item_key is null or item_key in ('','j0') or item_key is distinct from match_key then
    raise exception '구매할 물품과 수량, 희망 총액을 확인해 주세요.';
  end if;
  if wallet<cost then raise exception '구매 요청에 맡길 코인이 부족합니다.'; end if;
  wallet=wallet-cost;
  insert into public.baba_market_buy_requests(buyer,buyer_name,item,qty,price) values(m,n,item_key,num,cost);
 elsif op='withdraw' then
  wallet=wallet+req.price;
 else
  -- match_key is derived from the exact stock key by the server, never from the client.
  if item_key is null or item_key in ('','j0') or req.item is distinct from match_key
    or (req.item<>item_key and req.item !~ '^want_(rod|reel)_[SABC]$') then
   raise exception '요청한 물품과 등급을 확인해 주세요.';
  end if;
  bag=coalesce(c->'bag','{}'::jsonb);
  owned=coalesce((bag->>item_key)::bigint,0);
  select count(*) into equipped from jsonb_each(body->'crew') h,
    lateral jsonb_array_elements_text(jsonb_build_array(h.value->'rod',h.value->'reel',h.value->'jig',h.value->'shirt',h.value->'pants')||coalesce(h.value->'slots','[]')) eq(val)
    where eq.val=item_key;
  damaged=coalesce(jsonb_array_length(c#>array['wornStock',item_key]),0);
  if owned-equipped-damaged<req.qty then raise exception '미장착 수량을 확인해 주세요. 로드와 릴은 내구도 100만 판매할 수 있습니다.'; end if;
  select * into receiving from public.baba_rpg_profiles where member_id=req.buyer for update;
  receiver=receiving.state->>'active';
  if receiver is null or jsonb_typeof(receiving.state#>array['crew',receiver]) is distinct from 'object' then
   raise exception '구매자 보관함을 확인할 수 없습니다.';
  end if;
  destination=coalesce(receiving.state#>array['crew',receiver,'bag'],'{}'::jsonb);
  if jsonb_typeof(destination) is distinct from 'object' then raise exception '구매자 보관함을 확인할 수 없습니다.'; end if;
  existing=coalesce((destination->>item_key)::bigint,0);
  if existing>max_integer-req.qty then raise exception '보유 수량 범위를 초과했습니다.'; end if;
  destination=jsonb_set(destination,array[item_key],to_jsonb(existing+req.qty));
  update public.baba_rpg_profiles set revision=revision+1,state=jsonb_set(state,array['crew',receiver,'bag'],destination)
   where member_id=req.buyer;
  c=jsonb_set(c,'{bag}',jsonb_set(bag,array[item_key],to_jsonb(owned-req.qty)));
  wallet=wallet+req.price;
  insert into public.baba_market_buy_notices(listing_id,buyer,seller_name,item,qty,price)
    values(req.id,req.buyer,n,item_key,req.qty,req.price);
 end if;
 if wallet not between 0 and max_integer then raise exception '코인 정산 범위를 확인해 주세요.'; end if;
 if op<>'request' then delete from public.baba_market_buy_requests where id=req.id; end if;
 c=jsonb_set(c,'{coins}',to_jsonb(wallet));
 update public.baba_rpg_profiles set revision=revision+1,state=jsonb_set(body,array['crew',hero],c) where member_id=m;
 insert into public.baba_rpg_receipts(member_id,action,request_id,result) values(m,'market:'||op,rid,'{}'::jsonb);
end;
$trade$;
revoke all on function public.baba_market_request_trade(text,text,bigint,jsonb,text,uuid,uuid,text,text,bigint,bigint) from public,anon,authenticated;
grant execute on function public.baba_market_request_trade(text,text,bigint,jsonb,text,uuid,uuid,text,text,bigint,bigint) to service_role;
