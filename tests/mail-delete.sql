-- Synthetic mail only. Supplying every identity explicitly avoids advancing
-- the real mail sequence, which would not be undone by ROLLBACK.
begin;
set local role service_role;
do $test$
declare
 a text := gen_random_uuid()::text;
 b text := gen_random_uuid()::text;
 outsider text := gen_random_uuid()::text;
 first_id bigint := 8500000000000000 + floor(random()*1000000000)::bigint;
 mail_id bigint;
 receipt uuid;
 notice uuid := gen_random_uuid();
 gift jsonb;
 amount int;
begin
 assert not has_function_privilege('anon','public.baba_mail_delete(text,bigint,text)','execute');
 assert not has_function_privilege('authenticated','public.baba_mail_delete(text,bigint,text)','execute');

 -- Unread text can be removed without marking it read or hiding the sender's copy.
 insert into public.baba_mail_letters(id,sender,recipient,sender_name,recipient_name,request_id,message,items)
 overriding system value values(first_id,a,b,'A','B',gen_random_uuid(),'hello','[]');
 assert public.baba_mail_pending(b);
 assert public.baba_mail_delete(outsider,first_id,'sent')='missing';
 assert public.baba_mail_delete(outsider,first_id,'inbox')='missing';
 assert public.baba_mail_delete(a,first_id,'inbox')='missing';
 assert public.baba_mail_delete(b,first_id,'sent')='missing';
 assert public.baba_mail_delete(b,first_id,'all')='missing';
 assert public.baba_mail_delete(b,first_id,'inbox')='deleted';
 assert public.baba_mail_delete(b,first_id,'inbox')='deleted','recipient retry';
 assert not public.baba_mail_pending(b);
 assert exists(select 1 from public.baba_mail_letters where id=first_id and recipient_deleted_at is not null
   and sender_deleted_at is null and read_at is null and claimed_at is null);

 -- Reading either kind of gift cannot clear its badge. The sender may still
 -- hide the sent receipt before collection without affecting the recipient.
 for i in 1..2 loop
  mail_id := first_id+i;
  receipt := gen_random_uuid();
  amount := case when i=1 then 777 else 0 end;
  gift := case when i=1 then '[]'::jsonb else '[{"id":"rodS0","qty":1,"wear":[49]}]'::jsonb end;
  insert into public.baba_mail_letters(id,sender,recipient,sender_name,recipient_name,request_id,message,items,coins,read_at)
  overriding system value values(mail_id,a,b,'A','B',receipt,'',gift,amount,now());
  assert public.baba_mail_delete(b,mail_id,'inbox')='pending';
  begin
   update public.baba_mail_letters set recipient_deleted_at=now() where id=mail_id;
   raise exception 'unclaimed attachment was hidden';
  exception when check_violation then null;
  end;
  assert public.baba_mail_delete(a,mail_id,'sent')='deleted';
  assert public.baba_mail_delete(a,mail_id,'sent')='deleted','sender retry';
  assert public.baba_mail_pending(b);
  assert exists(select 1 from public.baba_mail_letters where id=mail_id and sender_deleted_at is not null
    and recipient_deleted_at is null and claimed_at is null and items=gift and coins=amount);
  -- Simulate a successful claim without ever touching a profile or wallet.
  update public.baba_mail_letters set claimed_at=now() where id=mail_id and recipient=b;
  assert not public.baba_mail_pending(b);
  assert public.baba_mail_delete(b,mail_id,'inbox')='deleted';
  assert exists(select 1 from public.baba_mail_letters where sender=a and request_id=receipt and id=mail_id
    and claimed_at is not null and sender_deleted_at is not null and recipient_deleted_at is not null
    and items=gift and coins=amount),'both hidden copies must retain the original transfer receipt';
 end loop;

 -- The administrator is also a recipient of the system notice. Hiding their
 -- own collected copy cannot remove another recipient's independent reward.
 insert into public.baba_mail_broadcasts(id,admin_id,message,items,coins,total) values(notice,a,'','[]',300,2);
 insert into public.baba_mail_letters(id,sender,recipient,sender_name,recipient_name,request_id,message,items,coins,broadcast_id)
 overriding system value values
  (first_id+3,'notice:'||notice::text,a,'관리자','A',gen_random_uuid(),'','[]',300,notice),
  (first_id+4,'notice:'||notice::text,b,'관리자','B',gen_random_uuid(),'','[]',300,notice);
 assert public.baba_mail_delete(a,first_id+3,'sent')='missing';
 assert public.baba_mail_delete(a,first_id+4,'inbox')='missing';
 assert public.baba_mail_delete(a,first_id+3,'inbox')='pending';
 update public.baba_mail_letters set read_at=now(),claimed_at=now() where id=first_id+3 and recipient=a;
 assert public.baba_mail_delete(a,first_id+3,'inbox')='deleted';
 assert not public.baba_mail_pending(a) and public.baba_mail_pending(b);
 assert public.baba_mail_delete(b,first_id+4,'inbox')='pending';
end
$test$;
rollback;
