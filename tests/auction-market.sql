-- Run against an empty auction schema, before any member uses it. No real profiles.
begin;
set local lock_timeout='2s';
set local plpgsql.check_asserts=on;
do $test$
declare
  a text:='auction-fixture-'||gen_random_uuid(); b text:='auction-fixture-'||gen_random_uuid();
  q uuid:=gen_random_uuid(); r uuid:=gen_random_uuid(); current_lot uuid;
  s jsonb:='{"active":"sanji","crew":{"sanji":{"coins":2000000,"bag":{"j0":1}}},"trips":{"keep":1}}';
  first_lot jsonb:='{"item":"royalrodv2_2200_55_100_50_10","epic":true,"quality":100,"basePrice":243750,"startPrice":731250}';
  other_lot jsonb:='{"item":"cursedRod","epic":false,"quality":null,"basePrice":50000,"startPrice":50000}';
  board jsonb; lot jsonb; rowdata public.baba_rpg_profiles;
begin
  if exists(select from public.baba_auction_lots) then raise exception 'Use an empty auction schema'; end if;
  assert not has_function_privilege('authenticated','public.baba_auction_bid(text,text,uuid,bigint,uuid,text,bigint,jsonb)','EXECUTE');
  assert not has_function_privilege('anon','public.baba_auction_board(text,jsonb)','EXECUTE');
  assert not has_table_privilege('anon','public.baba_auction_lots','INSERT');
  assert not has_table_privilege('authenticated','public.baba_auction_bids','SELECT');
  insert into public.baba_rpg_profiles(member_id,revision,state) values(a,5,s),(b,2,s);
  set local role service_role;
  board:=public.baba_auction_board(a,first_lot);
  lot:=board#>'{listings,0}'; current_lot:=(lot->>'id')::uuid;
  assert (board->>'endsAt')::bigint%10800000=0;
  assert (board->>'endsAt')::bigint-(board->>'serverNow')::bigint between 0 and 10800000;
  assert (lot->>'step')::int=73125 and (lot->>'minimum')::int=731250;
  assert public.baba_auction_board(b,other_lot)#>'{listings,0}'=lot;
  assert (select count(*) from public.baba_auction_lots)=1;
  begin
    perform public.baba_auction_bid(a,'A',current_lot,731249,q,'sanji',5,s);
    assert false,'below opening price';
  exception when sqlstate 'P0001' then assert sqlerrm like '최소 입찰가%'; end;
  begin
    perform public.baba_auction_bid(a,'A',current_lot,731250,q,'nami',5,s);
    assert false,'wrong character';
  exception when sqlstate 'P0001' then assert sqlerrm='RPG_HERO_CHANGED'; end;
  begin
    perform public.baba_auction_bid(a,'A',current_lot,731250,q,'sanji',4,s);
    assert false,'stale profile';
  exception when sqlstate 'P0001' then assert sqlerrm='RPG_CONFLICT'; end;
  perform public.baba_auction_bid(a,'A',current_lot,731250,q,'sanji',5,s);
  perform public.baba_auction_bid(a,'A',current_lot,731250,q,'sanji',5,s);
  select * into rowdata from public.baba_rpg_profiles where member_id=a;
  assert rowdata.revision=6 and rowdata.state#>>'{crew,sanji,coins}'='1268750';
  assert public.baba_auction_board(a,other_lot)#>>'{listings,0,mine}'='true';
  begin
    perform public.baba_auction_bid(a,'A',current_lot,804375,gen_random_uuid(),'sanji',6,rowdata.state);
    assert false,'self outbid';
  exception when sqlstate 'P0001' then assert sqlerrm like '이미 최고%'; end;
  begin
    perform public.baba_auction_bid(b,'B',current_lot,804374,r,'sanji',2,s);
    assert false,'below minimum';
  exception when sqlstate 'P0001' then assert sqlerrm like '최소 입찰가%'; end;
  begin
    perform public.baba_auction_bid(b,'B',current_lot,2000001,r,'sanji',2,s);
    assert false,'insufficient';
  exception when sqlstate 'P0001' then assert sqlerrm like '보유 코인%'; end;
  perform public.baba_auction_bid(b,'B',current_lot,804376,r,'sanji',2,s);
  -- A lost the lead. Replaying its old successful request must not charge again.
  perform public.baba_auction_bid(a,'A',current_lot,731250,q,'sanji',5,s);
  select * into rowdata from public.baba_rpg_profiles where member_id=a;
  assert rowdata.revision=7 and rowdata.state=s;
  lot:=public.baba_auction_board(a,first_lot)#>'{listings,0}';
  assert lot->>'myBid'='731250' and lot->>'leader'='B' and lot->>'price'='804376' and lot->>'bids'='2';
  assert lot->>'minimum'='877501' and lot->>'mine'='false';
  assert public.baba_auction_settle()=0;
  update public.baba_auction_lots set starts_at=starts_at-interval '3 hours',ends_at=ends_at-interval '3 hours' where baba_auction_lots.id=current_lot;
  begin
    perform public.baba_auction_bid(a,'A',current_lot,877501,gen_random_uuid(),'sanji',7,s);
    assert false,'late bid';
  exception when sqlstate 'P0001' then assert sqlerrm like '경매가 끝%'; end;
  assert public.baba_auction_settle()=1;
  assert public.baba_auction_settle()=0;
  perform public.baba_auction_bid(b,'B',current_lot,804376,r,'sanji',2,s);
  select * into rowdata from public.baba_rpg_profiles where member_id=b;
  assert rowdata.revision=4 and rowdata.state#>>'{crew,sanji,coins}'='1195624';
  assert rowdata.state#>>'{crew,sanji,bag,royalrodv2_2200_55_100_50_10}'='1';
  assert rowdata.state#>>'{crew,sanji,bag,j0}'='1' and rowdata.state->'trips'=s->'trips';
  board:=public.baba_auction_board(b,other_lot);
  assert board#>>'{history,0,won}'='true' and board#>>'{history,0,price}'='804376';
  assert board#>>'{listings,0,item}'='cursedRod';
  assert public.baba_auction_board(a,first_lot)#>>'{history,0,won}'='false';
  update public.baba_auction_lots set starts_at=starts_at-interval '6 hours',ends_at=ends_at-interval '6 hours' where settled_at is null;
  -- The board catches up on an unsold lot even when cron has not run.
  perform public.baba_auction_board(b,first_lot);
  assert (select count(*) from public.baba_auction_lots where settled_at is not null)=2;
  assert (select count(*) from public.baba_auction_bids)=2;
  assert (select revision from public.baba_rpg_profiles where member_id=b)=4;
  reset role;
end $test$;
select 'auction fixture passed' as verification;
rollback;
