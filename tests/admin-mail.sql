-- Run in an EMPTY, isolated test database with the game mail migrations.
-- No member, letter or receipt in the test database may predate this test.
begin;
do $test$
declare
  m text:='admin';
  b text:='member-b';
  c text:='no-hero';
  token uuid:=gen_random_uuid();
  coin_token uuid:=gen_random_uuid();
  old_roster text;
  roster text;
  receipt jsonb;
  reward jsonb:='[{"id":"forge7_rodS0","qty":2,"wear":[]},{"id":"rubyGem","qty":3,"wear":[]}]';
  fixture jsonb:='{"active":"nami","crew":{"nami":{"coins":23,"bag":{"rubyGem":1},"wornStock":{},"slots":[]}}}';
  result jsonb;
  letter bigint;
  role_name name;
begin
  if exists(select 1 from public.baba_rpg_member_names) or exists(select 1 from public.baba_mail_letters)
     or exists(select 1 from public.baba_mail_broadcasts) or exists(select 1 from public.baba_rpg_profiles)
    then raise exception 'Use an empty test database'; end if;
  foreach role_name in array array['anon','authenticated'] loop
    if has_table_privilege(role_name,'public.baba_mail_broadcasts','SELECT,INSERT,UPDATE,DELETE')
       or has_function_privilege(role_name,'public.baba_mail_audience()','EXECUTE')
       or has_function_privilege(role_name,'public.baba_mail_broadcast(text,uuid,text,text,integer,jsonb)','EXECUTE')
    then raise exception 'Direct client access to broadcasts'; end if;
  end loop;

  insert into public.baba_rpg_member_names(member_id,nickname) values (m,'관리자'),(b,'회원'),(c,'회원');
  insert into public.baba_rpg_profiles(member_id,revision,state) values(m,8,fixture),(b,10,fixture);
  old_roster:=public.baba_mail_audience()->>'roster';
  -- Changing only identities, not the count, must still require a new preview.
  update public.baba_rpg_member_names set member_id='replaced' where member_id=c;
  begin
    perform public.baba_mail_broadcast(m,token,old_roster,'이벤트',1234,reward);
    raise exception using errcode='P0004',message='Roster change ignored';
  exception when raise_exception then if sqlerrm<>'ROSTER_CHANGED' then raise; end if; end;
  update public.baba_rpg_member_names set member_id=c where member_id='replaced';
  if exists(select 1 from public.baba_mail_letters) or exists(select 1 from public.baba_mail_broadcasts)
   then raise exception 'Stale preview created a letter or receipt'; end if;
  receipt:=public.baba_mail_broadcast(m,token,old_roster,'이벤트',1234,reward);
  if receipt is distinct from '{"total":3,"replayed":false}'::jsonb or
     (select count(*) from public.baba_mail_letters where broadcast_id=token and coins=1234 and items=reward)<>3
     or not public.baba_mail_pending(m) or not public.baba_mail_pending(b) or not public.baba_mail_pending(c)
     or exists(select 1 from public.baba_rpg_profiles where state<>fixture)
    then raise exception 'Wrong per-member copy or premature payout'; end if;
  insert into public.baba_rpg_member_names(member_id,nickname) values ('later','나중에 가입');
  if public.baba_mail_broadcast(m,token,old_roster,'이벤트',1234,reward) is distinct from '{"total":3,"replayed":true}'::jsonb
     or public.baba_mail_pending('later') or (select count(*) from public.baba_mail_letters)<>3
    then raise exception 'Lost response duplicated or extended a batch'; end if;
  begin
    perform public.baba_mail_broadcast(m,token,old_roster,'이벤트',5000,reward);
    raise exception using errcode='P0004',message='Reused token changed rewards';
  exception when raise_exception then if sqlerrm not like '이미%' then raise; end if; end;

  select id into strict letter from public.baba_mail_letters where recipient=b;
  update public.baba_mail_letters set read_at=now() where id=letter;
  if not public.baba_mail_pending(b) then raise exception 'Read hid rewards'; end if;
  begin
    perform public.baba_mail_transfer(m,'관리자',8,fixture,null,null,null,null,letter);
    raise exception using errcode='P0004',message='Different account claimed a notice';
  exception when raise_exception then if sqlerrm not like '받은 우편%' then raise; end if; end;
  begin
    perform public.baba_mail_transfer(b,'회원',9,fixture,null,null,null,null,letter);
    raise exception using errcode='P0004',message='Stale claim debited the mail';
  exception when raise_exception then if sqlerrm<>'RPG_CONFLICT' then raise; end if; end;
  receipt:=public.baba_mail_transfer(b,'회원',10,fixture,null,null,null,null,letter);
  if public.baba_mail_transfer(b,'회원',10,fixture,null,null,null,null,letter) is distinct from receipt
     or public.baba_mail_pending(b) or not public.baba_mail_pending(m) or not public.baba_mail_pending(c)
    then raise exception 'Claim retry or independent badges incorrect'; end if;
  select state into strict result from public.baba_rpg_profiles where member_id=b and revision=11;
  if result#>>'{crew,nami,coins}' is distinct from '1257' or
     result#>'{crew,nami,bag}' is distinct from '{"rubyGem":4,"forge7_rodS0":2}'::jsonb
    then raise exception 'Mixed payout incorrect'; end if;

  roster:=public.baba_mail_audience()->>'roster';
  perform public.baba_mail_broadcast(m,coin_token,roster,'',500,'[]');
  select id into strict letter from public.baba_mail_letters where recipient=b and broadcast_id=coin_token;
  update public.baba_mail_letters set read_at=now() where id=letter;
  if not public.baba_mail_pending(b) then raise exception 'Unclaimed coins hidden'; end if;
  perform public.baba_mail_transfer(b,'회원',11,result,null,null,null,null,letter);
  perform public.baba_mail_transfer(b,'회원',11,result,null,null,null,null,letter);
  if public.baba_mail_pending(b) or not exists(select 1 from public.baba_rpg_profiles where member_id=b
       and revision=12 and state#>>'{crew,nami,coins}'='1757' and state#>>'{crew,nami,bag,rubyGem}'='4')
    then raise exception 'Coins alone paid incorrectly'; end if;

  perform public.baba_mail_broadcast(m,gen_random_uuid(),roster,'운영 공지',0,'[]');
  if not public.baba_mail_pending(b) then raise exception 'Missing text-only badge'; end if;
  update public.baba_mail_letters set read_at=now() where recipient=b and message='운영 공지';
  if public.baba_mail_pending(b) then raise exception 'Text-only notice did not clear'; end if;
  perform public.baba_mail_broadcast(m,gen_random_uuid(),roster,'',0,reward);
  select id into strict letter from public.baba_mail_letters where recipient=c and broadcast_id=token;
  insert into public.baba_rpg_profiles(member_id,revision,state) values(c,1,fixture);
  perform public.baba_mail_transfer(c,'회원',1,fixture,null,null,null,null,letter);
  if not exists(select 1 from public.baba_rpg_profiles where member_id=c and state#>>'{crew,nami,coins}'='1257')
     or not exists(select 1 from public.baba_rpg_profiles where member_id=m and state=fixture and revision=8)
    then raise exception 'Deferred receipt or administrator balance incorrect'; end if;
end;
$test$;
select 'PASS' as admin_mail;
rollback;
