-- Run after applying the purchase request migration.
-- Only random test identities are written. No fixture survives the transaction.
begin;
set local statement_timeout = '20s';
set local lock_timeout = '3s';

do $permissions$
declare
  r text;
  t text;
  f text;
begin
  foreach t in array array['public.baba_market_buy_requests','public.baba_market_buy_notices'] loop
    if not (select relrowsecurity from pg_class where oid=t::regclass) then
      raise exception 'RLS is disabled on %',t;
    end if;
    foreach r in array array['anon','authenticated'] loop
      if has_table_privilege(r,t,'select,insert,update,delete')
         or has_any_column_privilege(r,t,'select,insert,update') then
        raise exception 'direct client access for % on %',r,t;
      end if;
    end loop;
    if not (has_table_privilege('service_role',t,'select') and
            has_table_privilege('service_role',t,'insert') and
            has_table_privilege('service_role',t,'delete')) then
      raise exception 'missing service permissions on %',t;
    end if;
  end loop;
  if not has_column_privilege('service_role','public.baba_market_buy_requests','id','update') then
    raise exception 'missing row lock privilege';
  end if;
  foreach f in array array[
    'public.baba_market_request_trade(text,text,bigint,jsonb,text,uuid,uuid,text,text,bigint,bigint)',
    'public.baba_market_board(text,text,text,text[],text[],integer)'
  ] loop
    if has_function_privilege('anon',f,'execute') or has_function_privilege('authenticated',f,'execute')
       or not has_function_privilege('service_role',f,'execute')
       or (select prosecdef from pg_proc where oid=f::regprocedure) then
      raise exception 'unsafe RPC permissions on %',f;
    end if;
  end loop;
end;
$permissions$;

-- Exercise the same role as the Edge Function, including SELECT FOR UPDATE.
set local role service_role;
do $scenarios$
declare
  suffix text:=gen_random_uuid()::text;
  buyer_id text:='test_b_'||suffix;
  seller_id text:='test_s_'||suffix;
  outsider text:='test_o_'||suffix;
  buyer_label text:='buyer_'||suffix;
  seller_label text:='seller_'||suffix;
  acc_key text:='test_acc_'||suffix;
  misc_key text:='test_misc_'||suffix;
  gear_key text:='rodS1';
  exact_key text:='royalrod_2200_55_100_30_6';
  post_id uuid:=gen_random_uuid();
  fill_id uuid:=gen_random_uuid();
  withdraw_id uuid:=gen_random_uuid();
  private_id uuid:=gen_random_uuid();
  first_id uuid;
  cancel_id uuid;
  epic_id uuid;
  extra_id uuid;
  before_b jsonb;
  before_s jsonb;
  b jsonb;
  s jsonb;
  page jsonb;
  x record;
  expected_error text;
  checked integer:=0;
begin
  -- One rod is equipped by a different character and one spare has 45 durability.
  before_b:='{"active":"b1","crew":{"b1":{"coins":1000,"bag":{"rodS1":1},"slots":[]},"b2":{"slots":[]}}}'::jsonb;
  before_s:='{"active":"s1","crew":{"s1":{"coins":50,"bag":{"rodS1":4,"rodS2":8},"slots":[],"wornStock":{"rodS1":[45]}},"s2":{"rod":"rodS1","slots":[]}}}'::jsonb;
  insert into public.baba_rpg_profiles(member_id,revision,state) values
    (buyer_id,10,before_b),(seller_id,20,before_s);

  -- Negative tests explicitly inspect the expected business error. A false
  -- success raises a distinct SQLSTATE so it cannot be swallowed by the test.
  for x in select * from (values
    (gear_key,gear_key,1::bigint,1001::bigint,'코인이 부족'),
    (gear_key,gear_key,0,1,'물품과 수량'),
    (gear_key,gear_key,1,0,'물품과 수량'),
    (gear_key,gear_key,9007199254740992,1,'물품과 수량'),
    (gear_key,gear_key,1,9007199254740992,'물품과 수량'),
    ('j0','j0',1,10,'물품과 수량'),
    (gear_key,'rodS2',1,10,'물품과 수량')
  ) as t(item,match_key,qty,price,msg) loop
    begin
      perform public.baba_market_request_trade(buyer_id,buyer_label,10,before_b,'request',
        gen_random_uuid(),null,x.item,x.match_key,x.qty,x.price);
      raise exception using errcode='XX000',message='invalid request accepted';
    exception when sqlstate 'P0001' then
      if strpos(sqlerrm,x.msg)=0 then raise; end if;
      checked:=checked+1;
    end;
  end loop;
  if checked<>7 or exists(select 1 from public.baba_market_buy_requests where buyer=buyer_id)
     or exists(select 1 from public.baba_rpg_receipts where member_id=buyer_id)
     or not exists(select 1 from public.baba_rpg_profiles where member_id=buyer_id and revision=10 and state=before_b)
  then raise exception 'failed request changed buyer state'; end if;

  perform public.baba_market_request_trade(buyer_id,buyer_label,10,before_b,'request',post_id,null,gear_key,gear_key,2,300);
  perform public.baba_market_request_trade(buyer_id,buyer_label,10,before_b,'request',post_id,null,gear_key,gear_key,2,300);
  select id into strict first_id from public.baba_market_buy_requests where buyer=buyer_id;
  select state into strict b from public.baba_rpg_profiles where member_id=buyer_id and revision=11;
  if b is distinct from jsonb_set(before_b,'{crew,b1,coins}','700')
     or not exists(select 1 from public.baba_market_buy_requests where id=first_id and item=gear_key and qty=2 and price=300)
     or exists(select 1 from public.baba_market_listings where seller=buyer_id)
  then raise exception 'escrow, bundle price or duplicate post failed'; end if;

  for x in select * from (values
    (buyer_id,buyer_label,11,b,'fulfill',gear_key,gear_key,'본인의 구매 요청에는'),
    (seller_id,seller_label,20,before_s,'withdraw',null,null,'본인의 구매 요청만'),
    (seller_id,seller_label,19,before_s,'fulfill',gear_key,gear_key,'RPG_CONFLICT'),
    (seller_id,seller_label,20,before_s,'fulfill','rodS2','rodS2','물품과 등급'),
    (seller_id,seller_label,20,before_s,'fulfill','rodS2',gear_key,'물품과 등급'),
    (seller_id,seller_label,20,jsonb_set(before_s,'{crew,s1,bag,rodS1}','3'),'fulfill',gear_key,gear_key,'미장착 수량'),
    (seller_id,seller_label,20,jsonb_set(before_s,'{crew,s1,wornStock,rodS1}','[45,50]'),'fulfill',gear_key,gear_key,'미장착 수량'),
    (seller_id,seller_label,20,jsonb_set(before_s,'{crew,s1,coins}','9007199254740991'),'fulfill',gear_key,gear_key,'코인 정산 범위')
  ) as t(actor,nick,rev,body,op,item,match_key,msg) loop
    begin
      perform public.baba_market_request_trade(x.actor,x.nick,x.rev,x.body,x.op,
        gen_random_uuid(),first_id,x.item,x.match_key,null,null);
      raise exception using errcode='XX000',message='invalid fulfillment or cancellation accepted';
    exception when sqlstate 'P0001' then
      if strpos(sqlerrm,x.msg)=0 then raise; end if;
      checked:=checked+1;
    end;
  end loop;
  if checked<>15 or not exists(select 1 from public.baba_market_buy_requests where id=first_id)
     or exists(select 1 from public.baba_market_buy_notices where buyer=buyer_id)
     or not exists(select 1 from public.baba_rpg_profiles where member_id=buyer_id and revision=11 and state=b)
     or not exists(select 1 from public.baba_rpg_profiles where member_id=seller_id and revision=20 and state=before_s)
  then raise exception 'failed fulfillment changed escrow, notices, or profiles'; end if;

  -- Switch the buyer's active character after posting. It now owns the pooled bag.
  b:='{"active":"b2","crew":{"b1":{"slots":[]},"b2":{"coins":700,"bag":{"rodS1":1},"slots":[]}}}'::jsonb;
  update public.baba_rpg_profiles set state=b,revision=12 where member_id=buyer_id;
  perform public.baba_market_request_trade(seller_id,seller_label,20,before_s,'fulfill',fill_id,first_id,gear_key,gear_key,999,999);
  perform public.baba_market_request_trade(seller_id,seller_label,20,before_s,'fulfill',fill_id,first_id,gear_key,gear_key,999,999);
  select state into strict s from public.baba_rpg_profiles where member_id=seller_id and revision=21;
  if s is distinct from jsonb_set(jsonb_set(before_s,'{crew,s1,coins}','350'),'{crew,s1,bag,rodS1}','2')
     or not exists(select 1 from public.baba_rpg_profiles where member_id=buyer_id and revision=13
       and state=jsonb_set(b,'{crew,b2,bag,rodS1}','3'))
     or exists(select 1 from public.baba_market_buy_requests where id=first_id)
     or not exists(select 1 from public.baba_market_buy_notices where listing_id=first_id and buyer=buyer_id
       and seller_name=seller_label and item=gear_key and qty=2 and price=300)
     or (select count(*) from public.baba_rpg_receipts where member_id=seller_id and action='market:fulfill' and request_id=fill_id)<>1
  then raise exception 'sale, owner switch, durability, receipt or buyer notice incorrect'; end if;
  b:=jsonb_set(b,'{crew,b2,bag,rodS1}','3');
  begin
    perform public.baba_market_request_trade(seller_id,seller_label,21,s,'fulfill',gen_random_uuid(),first_id,gear_key,gear_key,null,null);
    raise exception using errcode='XX000',message='second sale accepted';
  exception when sqlstate 'P0001' then if strpos(sqlerrm,'이미 완료')=0 then raise; end if; end;
  begin
    perform public.baba_market_request_trade(buyer_id,buyer_label,13,b,'withdraw',gen_random_uuid(),first_id,null,null,null,null);
    raise exception using errcode='XX000',message='refund after sale accepted';
  exception when sqlstate 'P0001' then if strpos(sqlerrm,'이미 완료')=0 then raise; end if; end;
  delete from public.baba_market_buy_notices where listing_id=first_id and buyer=seller_id;
  if not exists(select 1 from public.baba_market_buy_notices where buyer=buyer_id and listing_id=first_id)
  then raise exception 'other member acknowledged buyer notice'; end if;
  delete from public.baba_market_buy_notices where listing_id=first_id and buyer=buyer_id;
  if found is not true then raise exception 'buyer acknowledgement failed'; end if;

  perform public.baba_market_request_trade(buyer_id,buyer_label,13,b,'request',gen_random_uuid(),null,gear_key,gear_key,5,700);
  select id into strict cancel_id from public.baba_market_buy_requests where buyer=buyer_id;
  select state into strict before_b from public.baba_rpg_profiles where member_id=buyer_id and revision=14;
  if before_b is distinct from jsonb_set(b,'{crew,b2,coins}','0') then raise exception 'exact-wallet escrow failed'; end if;
  perform public.baba_market_request_trade(buyer_id,buyer_label,14,before_b,'withdraw',withdraw_id,cancel_id,null,null,null,null);
  perform public.baba_market_request_trade(buyer_id,buyer_label,14,before_b,'withdraw',withdraw_id,cancel_id,null,null,null,null);
  if not exists(select 1 from public.baba_rpg_profiles where member_id=buyer_id and revision=15 and state=b)
     or exists(select 1 from public.baba_market_buy_requests where id=cancel_id)
     or exists(select 1 from public.baba_market_buy_notices where listing_id=cancel_id)
  then raise exception 'refund did not return exactly the escrowed amount'; end if;
  begin
    perform public.baba_market_request_trade(seller_id,seller_label,21,s,'fulfill',gen_random_uuid(),cancel_id,gear_key,gear_key,null,null);
    raise exception using errcode='XX000',message='sale after cancellation accepted';
  exception when sqlstate 'P0001' then if strpos(sqlerrm,'이미 완료')=0 then raise; end if; end;

  -- Matching a grade must preserve the actual item's complete stat key.
  perform public.baba_market_request_trade(buyer_id,buyer_label,15,b,'request',gen_random_uuid(),null,'want_rod_S','want_rod_S',1,100);
  select id into strict epic_id from public.baba_market_buy_requests where buyer=buyer_id;
  s:=jsonb_set(s,array['crew','s1','bag',exact_key],'1');
  update public.baba_rpg_profiles set state=s,revision=22 where member_id=seller_id;
  begin
    perform public.baba_market_request_trade(seller_id,seller_label,22,s,'fulfill',gen_random_uuid(),epic_id,exact_key,'want_rod_A',null,null);
    raise exception using errcode='XX000',message='wrong epic grade accepted';
  exception when sqlstate 'P0001' then if strpos(sqlerrm,'물품과 등급')=0 then raise; end if; end;
  perform public.baba_market_request_trade(seller_id,seller_label,22,s,'fulfill',gen_random_uuid(),epic_id,exact_key,'want_rod_S',null,null);
  if not exists(select 1 from public.baba_rpg_profiles where member_id=buyer_id and revision=17
     and state#>>array['crew','b2','bag',exact_key]='1' and state#>>'{crew,b2,coins}'='600'
     and not (state#>'{crew,b2,bag}' ? 'want_rod_S'))
     or not exists(select 1 from public.baba_market_buy_notices where listing_id=epic_id and buyer=buyer_id and item=exact_key)
  then raise exception 'epic stock key or notice was not preserved'; end if;

  -- Random taxonomy keys isolate these pages from any other board contents.
  insert into public.baba_market_buy_requests(buyer,buyer_name,item,qty,price)
    select buyer_id,buyer_label,acc_key,1,g from generate_series(1,51) g;
  insert into public.baba_market_buy_requests(buyer,buyer_name,item,qty,price)
    values(buyer_id,buyer_label,misc_key,1,70) returning id into extra_id;
  insert into public.baba_market_listings(id,seller,seller_name,recipient,recipient_name,item,qty,price)
    values(private_id,seller_id,seller_label,buyer_id,buyer_label,acc_key,1,80);
  page:=public.baba_market_board(buyer_id,'request','acc',array[acc_key],array[misc_key],0);
  if not (page->>'hasMore')::boolean or jsonb_array_length(page->'listings')<>50
    or exists(select 1 from jsonb_array_elements(page->'listings') e
      where e->>'buyer' is distinct from buyer_label or e->>'item' is distinct from acc_key or e->>'mine' is distinct from 'true' or e ? 'seller')
  then raise exception 'buyer list category or pagination failed'; end if;
  page:=public.baba_market_board(seller_id,'request','acc',array[acc_key],array[misc_key],50);
  if (page->>'hasMore')::boolean or jsonb_array_length(page->'listings')<>1
    or page#>>'{listings,0,mine}' is distinct from 'false' then raise exception 'request second page failed'; end if;
  page:=public.baba_market_board(seller_id,'request','etc',array[acc_key],array[misc_key],0);
  if jsonb_array_length(page->'listings')<>1 or page#>>'{listings,0,id}' is distinct from extra_id::text
    then raise exception 'miscellaneous filter failed'; end if;
  page:=public.baba_market_board(outsider,'sale','acc',array[acc_key],array[misc_key],0);
  if jsonb_array_length(page->'listings')<>0 then raise exception 'private sale exposed to outsider'; end if;
  page:=public.baba_market_board(buyer_id,'sale','acc',array[acc_key],array[misc_key],0);
  if jsonb_array_length(page->'listings')<>1 or page#>>'{listings,0,id}' is distinct from private_id::text
    or page#>>'{listings,0,seller}' is distinct from seller_label or page#>>'{listings,0,mine}' is distinct from 'false'
    then raise exception 'private sale missing for intended recipient'; end if;
  page:=public.baba_market_board(seller_id,'sale','acc',array[acc_key],array[misc_key],0);
  if page#>>'{listings,0,mine}' is distinct from 'true' then raise exception 'seller ownership incorrectly reported'; end if;
end;
$scenarios$;
select 'PASS: escrow, fulfillment, refunds, receipts, notices, grade keys, filtered pages and access controls' as test_result;
rollback;
