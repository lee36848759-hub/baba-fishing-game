-- Integration test for the installed mailbox migration. Run as a migration
-- role in a test database. All rows are synthetic and rolled back.
begin;
do $mail_test$
declare
  a text := gen_random_uuid()::text;
  b text := gen_random_uuid()::text;
  outsider text := gen_random_uuid()::text;
  a_name text := 'mail-a-' || a;
  b_name text := 'mail-b-' || b;
  third_name text := 'mail-c-' || outsider;
  send_key uuid := gen_random_uuid();
  fixture_a jsonb := '{
    "active":"nami","tradeLocks":{"a2":true},
    "crew":{
      "nami":{"coins":1500,"rod":"rodS0","condition":{"rod":83},"slots":[null,null,null,null],
        "bag":{"rodS0":4,"forge1_lab_reelS0":1,"rubyGem":7,"forgeStone":8,
               "a0":3,"a1":1,"a2":1,"j0":1},
        "wornStock":{"rodS0":[72,0,-2],"forge1_lab_reelS0":[41]}},
      "sanji":{"slots":["a1",null,null,null]}
    }}';
  fixture_b jsonb := '{
    "active":"robin","crew":{"robin":{"coins":50,"bag":{"rodS0":1,"rubyGem":1},
    "wornStock":{"rodS0":[32]},"slots":[null,null,null,null]}}}';
  bundle jsonb := '[
    {"id":"rodS0","qty":2},{"id":"forge1_lab_reelS0","qty":1},
    {"id":"rubyGem","qty":4},{"id":"a0","qty":2},{"id":"forgeStone","qty":3}]';
  receipt jsonb;
  collected jsonb;
  current_state jsonb;
  letter_id bigint;
  scenario record;
  role_name name;
  transfer_proc regprocedure :=
    'public.baba_mail_transfer(text,text,bigint,jsonb,uuid,text,text,jsonb,bigint,bigint,integer)';
  pending_proc regprocedure := 'public.baba_mail_pending(text)';
begin
  if not (select relrowsecurity from pg_class where oid='public.baba_mail_letters'::regclass)
     or exists (select 1 from pg_proc where oid in (transfer_proc, pending_proc) and prosecdef)
  then raise exception 'Mailbox must use RLS and invoker privileges'; end if;
  foreach role_name in array array['anon','authenticated'] loop
    if has_table_privilege(role_name,'public.baba_mail_letters','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
       or has_sequence_privilege(role_name,'public.baba_mail_letters_id_seq','USAGE,SELECT,UPDATE')
       or has_function_privilege(role_name,transfer_proc,'EXECUTE')
       or has_function_privilege(role_name,pending_proc,'EXECUTE')
    then raise exception 'Unexpected direct client privileges'; end if;
  end loop;
  if not (has_table_privilege('service_role','public.baba_mail_letters','SELECT')
      and has_table_privilege('service_role','public.baba_mail_letters','INSERT')
      and has_table_privilege('service_role','public.baba_mail_letters','UPDATE')
      and has_sequence_privilege('service_role','public.baba_mail_letters_id_seq','USAGE')
      and has_function_privilege('service_role',transfer_proc,'EXECUTE')
      and has_function_privilege('service_role',pending_proc,'EXECUTE'))
  then raise exception 'Missing game server privileges'; end if;

  insert into public.baba_rpg_profiles(member_id,revision,state)
    values (a,10,fixture_a),(b,20,fixture_b),(outsider,30,fixture_b);
  -- Two fixtures initially have the same nickname. Disambiguate before sending.
  insert into public.baba_rpg_member_names(member_id,nickname)
    values (a,a_name),(b,b_name),(outsider,b_name);
  begin
    perform public.baba_mail_transfer(a,a_name,10,fixture_a,gen_random_uuid(),b_name,'test',bundle,null);
    raise exception using errcode='P0004', message='Ambiguous recipient accepted';
  exception when raise_exception then
    if position('닉네임' in sqlerrm)=0 then raise; end if;
  end;
  update public.baba_rpg_member_names set nickname=third_name where member_id=outsider;

  -- An invalid later attachment must leave all earlier items and wear intact.
  for scenario in
    select * from (values
      (a_name,10,bundle,'자신에게'),
      (b_name,9,bundle,'RPG_CONFLICT'),
      (b_name,10,'[{"id":"rodS0","qty":2},{"id":"a2","qty":1}]'::jsonb,'거래 잠금'),
      (b_name,10,'[{"id":"rubyGem","qty":1},{"id":"a1","qty":1}]'::jsonb,'착용 중'),
      (b_name,10,'[{"id":"rodS0","qty":4}]'::jsonb,'착용 중'),
      (b_name,10,'[{"id":"rubyGem","qty":1},{"id":"rubyGem","qty":1}]'::jsonb,'첨부'),
      (b_name,10,'[{"id":"j0","qty":1}]'::jsonb,'첨부'),
      (b_name,10,'[{"id":"a0","qty":0}]'::jsonb,'첨부'),
      (b_name,10,bundle || '[{"id":"a2","qty":1}]'::jsonb,'메시지')
    ) tests(dst,rev,parts,expected)
  loop
    begin
      perform public.baba_mail_transfer(a,a_name,scenario.rev,fixture_a,gen_random_uuid(),
                                        scenario.dst,'test',scenario.parts,null,null,100);
      raise exception using errcode='P0004', message='Invalid send accepted';
    exception when raise_exception then
      if position(scenario.expected in sqlerrm)=0 then raise; end if;
    end;
  end loop;
  for scenario in
    select * from (values (-1,'코인'),(null,'코인'),(1501,'부족')) limits(amount,expected)
  loop
    begin
      perform public.baba_mail_transfer(a,a_name,10,fixture_a,gen_random_uuid(),b_name,'',bundle,null,null,scenario.amount);
      raise exception using errcode='P0004', message='Invalid coin debit accepted';
    exception when raise_exception then
      if position(scenario.expected in sqlerrm)=0 then raise; end if;
    end;
  end loop;
  begin
    perform public.baba_mail_transfer(a,a_name,10,jsonb_set(fixture_a,'{crew,nami,coins}','9999'),
      gen_random_uuid(),b_name,'','[]',null,null,3000);
    raise exception using errcode='P0004', message='Inflated wallet accepted';
  exception when raise_exception then if sqlerrm<>'RPG_CONFLICT' then raise; end if; end;
  if not exists (select 1 from public.baba_rpg_profiles where member_id=a and revision=10 and state=fixture_a)
     or exists (select 1 from public.baba_mail_letters where sender=a)
     or public.baba_mail_pending(b)
  then raise exception 'Rejected send changed state'; end if;

  receipt := public.baba_mail_transfer(a,a_name,10,fixture_a,gen_random_uuid(),b_name,'안녕하세요','[]',null);
  letter_id := (receipt->>'id')::bigint;
  if receipt->>'message' is distinct from '안녕하세요' or receipt->'items' is distinct from '[]'::jsonb
     or not public.baba_mail_pending(b) or public.baba_mail_pending(a)
     or not exists (select 1 from public.baba_rpg_profiles where member_id=a and revision=10 and state=fixture_a)
  then raise exception 'Text-only letter or unread status incorrect'; end if;
  update public.baba_mail_letters set read_at=now() where id=letter_id and recipient=b;
  if public.baba_mail_pending(b) then raise exception 'Read text-only letter is still pending'; end if;
  begin
    perform public.baba_mail_transfer(b,b_name,20,fixture_b,gen_random_uuid(),third_name,'답장','[]',null,letter_id);
    raise exception using errcode='P0004', message='Reply redirected to a different account';
  exception when raise_exception then
    if position('닉네임' in sqlerrm)=0 then raise; end if;
  end;
  perform public.baba_mail_transfer(b,b_name,20,fixture_b,gen_random_uuid(),a_name,'답장','[]',null,letter_id);
  if not public.baba_mail_pending(a) then raise exception 'Valid reply was not delivered'; end if;
  begin
    perform public.baba_mail_transfer(b,b_name,20,fixture_b,null,null,null,null,letter_id);
    raise exception using errcode='P0004', message='Text-only letter allowed collection';
  exception when raise_exception then
    if position('첨부' in sqlerrm)=0 then raise; end if;
  end;

  receipt := public.baba_mail_transfer(a,a_name,10,fixture_a,send_key,b_name,'',bundle,null,null,500);
  letter_id := (receipt->>'id')::bigint;
  if receipt->>'recipient' is distinct from b or receipt->>'sender' is distinct from a
     or receipt->>'coins' is distinct from '500' or receipt->>'broadcast_id' is not null
     or receipt->'items' is distinct from '[
       {"id":"rodS0","qty":2,"wear":[72,0]},{"id":"forge1_lab_reelS0","qty":1,"wear":[41]},
       {"id":"rubyGem","qty":4,"wear":[]},{"id":"a0","qty":2,"wear":[]},
       {"id":"forgeStone","qty":3,"wear":[]}]'::jsonb
  then raise exception 'Incorrect stock keys, quantities or durability in transit'; end if;
  -- Replay a lost reply with the original (now stale) revision.
  if public.baba_mail_transfer(a,a_name,10,fixture_a,send_key,b_name,'',bundle,null,null,500) is distinct from receipt
     or (select count(*) from public.baba_mail_letters where sender=a)<>2
  then raise exception 'Send replay must return the same letter'; end if;
  begin
    perform public.baba_mail_transfer(a,a_name,10,fixture_a,send_key,b_name,'',bundle,null,null,501);
    raise exception using errcode='P0004', message='Changed amount reused a send key';
  exception when raise_exception then if sqlerrm not like '이미%' then raise; end if; end;
  select state into strict current_state from public.baba_rpg_profiles where member_id=a and revision=11;
  if current_state#>>'{crew,nami,coins}' is distinct from '1000' or current_state#>'{crew,nami,bag}' is distinct from
       '{"rodS0":2,"forge1_lab_reelS0":0,"rubyGem":3,"forgeStone":5,"a0":1,"a1":1,"a2":1,"j0":1}'::jsonb
     or current_state#>'{crew,nami,wornStock}' is distinct from '{"rodS0":[-2],"forge1_lab_reelS0":[]}'::jsonb
     or current_state#>'{crew,nami,condition}' is distinct from '{"rod":83}'::jsonb
     or current_state#>'{crew,sanji}' is distinct from fixture_a#>'{crew,sanji}'
  then raise exception 'Sender inventory or equipment incorrect'; end if;

  update public.baba_mail_letters set read_at=now() where id=letter_id and recipient=b;
  if not public.baba_mail_pending(b) then raise exception 'Unclaimed items must remain pending'; end if;
  begin
    perform public.baba_mail_transfer(outsider,third_name,30,fixture_b,null,null,null,null,letter_id);
    raise exception using errcode='P0004', message='Non-recipient collected the items';
  exception when raise_exception then
    if position('받은 우편' in sqlerrm)=0 then raise; end if;
  end;
  begin
    perform public.baba_mail_transfer(b,b_name,19,fixture_b,null,null,null,null,letter_id);
    raise exception using errcode='P0004', message='Stale claim accepted';
  exception when raise_exception then
    if sqlerrm<>'RPG_CONFLICT' then raise; end if;
  end;
  if not exists (select 1 from public.baba_rpg_profiles where member_id=b and revision=20 and state=fixture_b)
     or not exists (select 1 from public.baba_rpg_profiles where member_id=outsider and revision=30 and state=fixture_b)
     or not public.baba_mail_pending(b)
  then raise exception 'Premature credit or invalid claim changed state'; end if;

  collected := public.baba_mail_transfer(b,b_name,20,fixture_b,null,null,null,null,letter_id);
  if collected->>'claimed_at' is null or collected->>'read_at' is null or public.baba_mail_pending(b)
     or public.baba_mail_transfer(b,b_name,20,fixture_b,null,null,null,null,letter_id) is distinct from collected
  then raise exception 'Claim status or replay incorrect'; end if;
  select state into strict current_state from public.baba_rpg_profiles where member_id=b and revision=21;
  if current_state#>>'{crew,robin,coins}' is distinct from '550' or current_state#>'{crew,robin,bag}' is distinct from
       '{"rodS0":3,"forge1_lab_reelS0":1,"rubyGem":5,"a0":2,"forgeStone":3}'::jsonb
     or current_state#>'{crew,robin,wornStock}' is distinct from
       '{"rodS0":[32,72,0],"forge1_lab_reelS0":[41]}'::jsonb
  then raise exception 'Claim did not credit the exact items once'; end if;

  -- A coin-only reply empties the wallet. Do not check the reduced balance
  -- before returning a replay receipt. Reading is not a claim.
  send_key:=gen_random_uuid();
  receipt:=public.baba_mail_transfer(b,b_name,21,current_state,send_key,a_name,'','[]',null,letter_id,550);
  if receipt->>'coins' is distinct from '550' or receipt->'items' is distinct from '[]'::jsonb
     or public.baba_mail_transfer(b,b_name,21,current_state,send_key,a_name,'','[]',null,letter_id,550) is distinct from receipt
     or not exists(select 1 from public.baba_rpg_profiles where member_id=b and revision=22 and state#>>'{crew,robin,coins}'='0')
  then raise exception 'Coin-only send or retry incorrect'; end if;
  letter_id:=(receipt->>'id')::bigint;
  update public.baba_mail_letters set read_at=now() where recipient=a;
  select state into strict current_state from public.baba_rpg_profiles where member_id=a and revision=11;
  if not public.baba_mail_pending(a) or current_state#>>'{crew,nami,coins}' is distinct from '1000'
  then raise exception 'Read incorrectly claimed coins or hid pending flag'; end if;
  collected:=public.baba_mail_transfer(a,a_name,11,current_state,null,null,null,null,letter_id,null,9999);
  if public.baba_mail_pending(a) or collected->>'claimed_at' is null
     or public.baba_mail_transfer(a,a_name,11,current_state,null,null,null,null,letter_id) is distinct from collected
     or not exists(select 1 from public.baba_rpg_profiles where member_id=a and revision=12
                   and state=jsonb_set(current_state,'{crew,nami,coins}','1550'))
  then raise exception 'Coin-only claim or replay incorrect'; end if;
end;
$mail_test$;
select 'PASS' as mailbox;
rollback;
