create table public.baba_market_listings (
  id uuid primary key,
  seller text not null,
  seller_name text not null,
  recipient text,
  recipient_name text,
  item text not null,
  qty bigint not null check (qty > 0),
  price bigint not null check (price between 1 and 9007199254740991),
  durability jsonb,
  created_at timestamptz not null default now(),
  check (recipient is distinct from seller)
);
alter table public.baba_market_listings enable row level security;
revoke all on public.baba_market_listings from public, anon, authenticated;
grant select,insert,delete on public.baba_market_listings to service_role;
create index baba_market_recent_idx on public.baba_market_listings (created_at desc,id desc);

create function public.baba_market_page(m text,skip_rows integer)
returns jsonb language sql stable security invoker set search_path to public,pg_temp as $$
 with page as materialized (
  select * from baba_market_listings where recipient is null or recipient=m or seller=m
  order by created_at desc,id desc limit 51 offset greatest(0,skip_rows)
 ), shown as (select * from page order by created_at desc,id desc limit 50)
 select jsonb_build_object('hasMore',(select count(*)>50 from page),'listings',
  coalesce((select jsonb_agg(jsonb_build_object('id',id,'item',item,'qty',qty,'price',price,
    'durability',durability,'seller',seller_name,'target',recipient_name,'mine',seller=m)
    order by created_at desc,id desc) from shown),'[]'::jsonb))
$$;

create function public.baba_market_trade(m text,n text,rev bigint,body jsonb,op text,rid uuid,
 listing_id uuid,item_key text,num bigint,cost bigint,target_nick text,has_wear boolean)
returns void language plpgsql security invoker set search_path to public,pg_temp as $$
declare
 entry baba_market_listings;
 recipient_id text; recipient_count integer; sid text; person text;
 p baba_rpg_profiles; seller_p baba_rpg_profiles;
 hero text; seller_hero text; c jsonb; bag jsonb; wear jsonb; damaged jsonb; reserved jsonb;
 owned bigint; used bigint; wallet bigint; seller_wallet bigint;
begin
 if op not in ('post','buy','cancel') or op is null or rid is null then raise exception '거래 요청을 확인해 주세요.'; end if;
 if op in ('buy','cancel') then select seller into sid from baba_market_listings where id=listing_id; end if;
 -- Match the advisory locks used by fishing, inventory and administrator RPCs.
 for person in select distinct u from unnest(array[m,sid]) u where u is not null order by u
 loop perform pg_advisory_xact_lock(hashtextextended(person,311)); end loop;
 if exists(select 1 from baba_rpg_receipts where member_id=m and action='market:'||op and request_id=rid) then return; end if;
 select * into p from baba_rpg_profiles where member_id=m for update;
 if p.revision is distinct from rev then raise exception 'RPG_CONFLICT'; end if;
 hero=body->>'active'; c=body#>array['crew',hero]; 
 if hero is null or c is null then raise exception '먼저 캐릭터를 선택해 주세요.'; end if;
 bag=coalesce(c->'bag','{}'); wear=coalesce(c->'wornStock','{}');
 wallet=coalesce((c->>'coins')::bigint,0);
 if op='post' then
  if coalesce(num,0)<1 or coalesce(cost,0)<1 or cost>9007199254740991 or item_key is null then raise exception '거래 수량과 가격을 확인해 주세요.'; end if;
  if nullif(btrim(target_nick),'') is not null then
   select count(*),min(member_id) into recipient_count,recipient_id from baba_rpg_member_names
   where nickname=btrim(target_nick);
   if recipient_count<>1 then raise exception '지정할 회원의 게임 닉네임을 확인해 주세요.'; end if;
   if recipient_id=m then raise exception '본인은 지정할 수 없습니다.'; end if;
  end if;
  owned=coalesce((bag->>item_key)::bigint,0);
  select count(*) into used from jsonb_each(body->'crew') h,
   lateral jsonb_array_elements_text(jsonb_build_array(h.value->'rod',h.value->'reel',h.value->'jig')||coalesce(h.value->'slots','[]')) as eq(item) where eq.item=item_key;
  if owned-used<num then raise exception '장착 중인 장비를 제외한 보유 수량을 확인해 주세요.'; end if;
  if has_wear then
   damaged=coalesce(wear->item_key,'[]');
   select coalesce(jsonb_agg(a order by k) filter (where k<=num),'[]'),
          coalesce(jsonb_agg(a order by k) filter (where k>num),'[]')
     into reserved,damaged from jsonb_array_elements(damaged) with ordinality e(a,k);
   wear=jsonb_set(wear,array[item_key],damaged);
  end if;
  bag=jsonb_set(bag,array[item_key],to_jsonb(owned-num));
  insert into baba_market_listings(id,seller,seller_name,recipient,recipient_name,item,qty,price,durability)
   values(rid,m,n,recipient_id,case when recipient_id is not null then btrim(target_nick) end,item_key,num,cost,reserved);
 else
  select * into entry from baba_market_listings where id=listing_id for update;
  if entry.id is null or (op='cancel' and entry.seller<>m) or (op='buy' and
    (entry.seller=m or (entry.recipient is not null and entry.recipient<>m))) then raise exception '이 거래를 진행할 수 없습니다.'; end if;
  if op='buy' then
   if wallet<entry.price then raise exception '코인이 부족합니다.'; end if;
   select * into seller_p from baba_rpg_profiles where member_id=entry.seller for update;
   seller_hero=seller_p.state->>'active';
   if seller_hero is null or seller_p.state#>array['crew',seller_hero] is null then raise exception '판매자 정산 정보를 확인해 주세요.'; end if;
   seller_wallet=coalesce((seller_p.state#>>array['crew',seller_hero,'coins'])::bigint,0)+entry.price;
   if seller_wallet>9007199254740991 then raise exception '코인 정산 범위를 초과했습니다.'; end if;
   update baba_rpg_profiles set revision=revision+1,state=jsonb_set(state,array['crew',seller_hero,'coins'],to_jsonb(seller_wallet)) where member_id=entry.seller;
   wallet=wallet-entry.price;
  end if;
  owned=coalesce((bag->>entry.item)::bigint,0)+entry.qty;
  if owned>9007199254740991 then raise exception '보유 수량 범위를 초과했습니다.'; end if;
  bag=jsonb_set(bag,array[entry.item],to_jsonb(owned));
  if entry.durability is not null then wear=jsonb_set(wear,array[entry.item],coalesce(wear->entry.item,'[]')||entry.durability); end if;
  delete from baba_market_listings where id=entry.id;
 end if;
 c=c||jsonb_build_object('coins',wallet,'bag',bag,'wornStock',wear);
 update baba_rpg_profiles set state=jsonb_set(body,array['crew',hero],c),revision=revision+1 where member_id=m;
 insert into baba_rpg_receipts(member_id,action,request_id,result) values(m,'market:'||op,rid,'{}');
end;
$$;
revoke all on function public.baba_market_page(text,integer), public.baba_market_trade(text,text,bigint,jsonb,text,uuid,uuid,text,bigint,bigint,text,boolean) from public,anon,authenticated;
grant execute on function public.baba_market_page(text,integer), public.baba_market_trade(text,text,bigint,jsonb,text,uuid,uuid,text,bigint,bigint,text,boolean) to service_role;
