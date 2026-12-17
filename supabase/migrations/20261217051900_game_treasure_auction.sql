-- Each server-time slot has one immutable item. The signed game function
-- supplies a fresh candidate on reads. Only the first one wins the unique key.
create table public.baba_auction_lots (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null unique,
  ends_at timestamptz not null,
  item text not null check (length(item) between 1 and 90),
  base_price bigint not null check (base_price > 0),
  start_price bigint not null check (start_price between base_price and 3*base_price),
  increment bigint generated always as ((start_price+9)/10) stored,
  epic boolean not null,
  quality int check (quality between 0 and 100),
  leader_id text,
  leader_name text,
  price bigint not null default 0,
  bids int not null default 0,
  settled_at timestamptz,
  check (ends_at=starts_at+interval '3 hours'),
  check ((leader_id is null and leader_name is null and bids=0 and price=0)
      or (leader_id is not null and leader_name is not null and bids>0 and price between start_price and 9007199254740991))
);
create index baba_auction_unsettled on public.baba_auction_lots(ends_at) where settled_at is null;
-- This ledger also provides a permanent per-member retry receipt.
create table public.baba_auction_bids (
  member_id text not null,
  request_id uuid not null,
  lot_id uuid not null references public.baba_auction_lots(id),
  amount bigint not null check (amount between 1 and 9007199254740991),
  placed_at timestamptz not null default clock_timestamp(),
  primary key(member_id,request_id)
);
create index baba_auction_bidder on public.baba_auction_bids (member_id,lot_id,amount desc);
create index baba_auction_lot_bids on public.baba_auction_bids (lot_id);
alter table public.baba_auction_lots enable row level security;
alter table public.baba_auction_bids enable row level security;
revoke all on public.baba_auction_lots,public.baba_auction_bids from public,anon,authenticated,service_role;
grant select,insert,update on public.baba_auction_lots to service_role;
grant select,insert on public.baba_auction_bids to service_role;

-- No client-side wallet arithmetic. Update the actual current character or
-- the existing account-level pending inventory if the player is between heroes.
create function public.baba_auction_credit(p_member text,p_coins bigint,p_item text)
returns void language plpgsql security invoker set search_path='' as $$
declare
  s jsonb; hero text; target text[]; contents jsonb; value bigint; active boolean;
begin
  if (p_item is null and coalesce(p_coins,0)<=0) or (p_item is not null and p_coins is distinct from 0)
  then raise exception 'INVALID_AUCTION_CREDIT'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_member,311));
  select state into strict s from public.baba_rpg_profiles where member_id=p_member for update;
  hero:=s->>'active';
  active:=hero is not null and jsonb_typeof(s#>array['crew',hero])='object';
  if p_item is null then
    target:=case when active then array['crew',hero,'coins'] else array['pendingCoins'] end;
    value:=coalesce((s#>>target)::bigint,0)+p_coins;
    if value>9007199254740991 then raise exception '코인 보유 한도를 확인해 주세요.'; end if;
    s:=jsonb_set(s,target,to_jsonb(value));
  else
    target:=case when active then array['crew',hero,'bag'] else array['pendingBag'] end;
    contents:=coalesce(s#>target,'{}'::jsonb);
    value:=coalesce((contents->>p_item)::bigint,0)+1;
    s:=jsonb_set(s,target,jsonb_set(contents,array[p_item],to_jsonb(value)));
  end if;
  update public.baba_rpg_profiles set state=s,revision=revision+1 where member_id=p_member;
end $$;

-- The row lock serializes settlement with bids. Prize and settlement mark
-- commit together. No bid means the system item simply expires.
create function public.baba_auction_settle()
returns integer language plpgsql security invoker set search_path='' as $$
declare lot public.baba_auction_lots; settled integer:=0;
begin
  for lot in select * from public.baba_auction_lots
    where settled_at is null and ends_at<=statement_timestamp() order by ends_at for update
  loop
    if lot.leader_id is not null then
      perform public.baba_auction_credit(lot.leader_id,0,lot.item);
    end if;
    update public.baba_auction_lots set settled_at=clock_timestamp() where id=lot.id;
    settled:=settled+1;
  end loop;
  return settled;
end $$;

create function public.baba_auction_bid(p_member text,p_nick text,p_lot uuid,p_price bigint,
  p_request uuid,p_expected text,p_revision bigint,p_body jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare
  lot public.baba_auction_lots; receipt public.baba_auction_bids; person text;
  profile public.baba_rpg_profiles; wallet bigint; target text[];
begin
  if p_member is null or p_request is null or p_lot is null or p_nick is null or p_price is null
    or p_price not between 1 and 9007199254740991 then raise exception '입찰 정보를 확인해 주세요.'; end if;
  select * into lot from public.baba_auction_lots where id=p_lot for update;
  if not found then raise exception '진행 중인 경매를 확인해 주세요.'; end if;
  -- Follow the same sorted account lock order as peer-to-peer market trades.
  for person in select distinct u from unnest(array[p_member,lot.leader_id]) u where u is not null order by u
  loop perform pg_advisory_xact_lock(hashtextextended(person,311)); end loop;
  select * into receipt from public.baba_auction_bids where member_id=p_member and request_id=p_request;
  if found then
    if receipt.lot_id<>p_lot or receipt.amount<>p_price then raise exception '이미 사용한 입찰 번호입니다.'; end if;
    return;
  end if;
  select * into profile from public.baba_rpg_profiles where member_id=p_member for update;
  if not found then raise exception '먼저 캐릭터를 선택해 주세요.'; end if;
  -- Recheck after all locks, including when a request waited over the deadline.
  if lot.settled_at is not null or clock_timestamp()<lot.starts_at or clock_timestamp()>=lot.ends_at
    then raise exception '경매가 끝났습니다. 새 물품을 확인해 주세요.'; end if;
  if lot.leader_id=p_member then raise exception '이미 최고 입찰자입니다.'; end if;
  if p_price < (case when lot.bids=0 then lot.start_price else lot.price+lot.increment end)
    then raise exception '최소 입찰가가 변경되었습니다. 최신 가격을 확인해 주세요.'; end if;
  if profile.revision is distinct from p_revision then raise exception 'RPG_CONFLICT'; end if;
  if p_expected is null or p_expected is distinct from (profile.state->>'active')
     or p_expected is distinct from (p_body->>'active') then raise exception 'RPG_HERO_CHANGED'; end if;
  -- p_body is created by the game service after pooling the shared wallet.
  target:=array['crew',p_expected,'coins'];
  wallet:=coalesce((p_body#>>target)::bigint,0);
  if wallet<p_price then raise exception '보유 코인이 부족합니다.'; end if;
  if lot.leader_id is not null then
    perform public.baba_auction_credit(lot.leader_id,lot.price,null);
  end if;
  update public.baba_rpg_profiles set state=jsonb_set(p_body,target,to_jsonb(wallet-p_price)),revision=revision+1
    where member_id=p_member;
  insert into public.baba_auction_bids(member_id,request_id,lot_id,amount) values(p_member,p_request,p_lot,p_price);
  update public.baba_auction_lots set leader_id=p_member,leader_name=p_nick,price=p_price,bids=bids+1 where id=p_lot;
end $$;

create function public.baba_auction_board(p_member text,p_candidate jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  slot timestamptz; lot public.baba_auction_lots; past jsonb; mine bigint;
begin
  if p_member is null then raise exception '회원 계정으로 접속해 주세요.'; end if;
  -- Fallback after a delayed or missed cron run. KST midnight is 15:00 UTC.
  if exists(select from public.baba_auction_lots where settled_at is null and ends_at<=statement_timestamp()) then
    perform public.baba_auction_settle();
  end if;
  slot:=date_bin(interval '3 hours',clock_timestamp(),timestamptz '2000-01-01 00:00:00+09');
  select * into lot from public.baba_auction_lots where starts_at=slot;
  if not found then
    insert into public.baba_auction_lots(starts_at,ends_at,item,base_price,start_price,quality,epic)
    values(slot,slot+interval '3 hours',p_candidate->>'item',(p_candidate->>'basePrice')::bigint,
      (p_candidate->>'startPrice')::bigint,(p_candidate->>'quality')::int,(p_candidate->>'epic')::boolean)
    on conflict(starts_at) do nothing;
    select * into strict lot from public.baba_auction_lots where starts_at=slot;
  end if;
  select max(amount) into mine from public.baba_auction_bids where member_id=p_member and lot_id=lot.id;
  select coalesce(jsonb_agg(r.entry order by r.closed desc),'[]'::jsonb) into past from (
    select l.ends_at as closed,jsonb_build_object('item',l.item,'price',l.price,'won',l.leader_id=p_member,
      'myBid',b.paid,'endedAt',floor(extract(epoch from l.ends_at)*1000)) as entry
    from (select lot_id,max(amount) paid from public.baba_auction_bids where member_id=p_member group by lot_id) b
      join public.baba_auction_lots l on l.id=b.lot_id where l.settled_at is not null order by l.ends_at desc limit 10
  ) r;
  return jsonb_build_object('side','auction','serverNow',floor(extract(epoch from clock_timestamp())*1000),
    'endsAt',floor(extract(epoch from lot.ends_at)*1000),'history',past,
    'listings',jsonb_build_array(jsonb_build_object('id',lot.id,'item',lot.item,'basePrice',lot.base_price,
      'startPrice',lot.start_price,'quality',lot.quality,'epic',lot.epic,'price',lot.price,
      'minimum',case when lot.bids=0 then lot.start_price else lot.price+lot.increment end,
      'step',lot.increment,'bids',lot.bids,'leader',lot.leader_name,'mine',coalesce(lot.leader_id=p_member,false),'myBid',coalesce(mine,0))));
end $$;

revoke all on function public.baba_auction_credit(text,bigint,text),public.baba_auction_settle(),
  public.baba_auction_bid(text,text,uuid,bigint,uuid,text,bigint,jsonb),public.baba_auction_board(text,jsonb)
  from public,anon,authenticated;
grant execute on function public.baba_auction_credit(text,bigint,text),public.baba_auction_settle(),
  public.baba_auction_bid(text,text,uuid,bigint,uuid,text,bigint,jsonb),public.baba_auction_board(text,jsonb)
  to service_role;

select cron.schedule('baba-auction-close','0 */3 * * *','select public.baba_auction_settle()');
