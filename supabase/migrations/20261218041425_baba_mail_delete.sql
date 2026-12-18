-- Keep delivery and claim receipts intact. Each party controls only its own copy.
alter table public.baba_mail_letters
 add column recipient_deleted_at timestamptz,
 add column sender_deleted_at timestamptz,
 add constraint baba_mail_keep_pending check (
  recipient_deleted_at is null or claimed_at is not null or (items='[]'::jsonb and coins=0)
 );

create or replace function public.baba_mail_pending(m text)
 returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.baba_mail_letters
   where recipient=m and recipient_deleted_at is null
     and (read_at is null or (claimed_at is null and (items<>'[]'::jsonb or coins>0))))
$$;

drop index public.baba_mail_waiting;
create index baba_mail_waiting on public.baba_mail_letters(recipient)
 where recipient_deleted_at is null and (read_at is null or (claimed_at is null and (items<>'[]'::jsonb or coins>0)));

create function public.baba_mail_delete(m text,letter_id bigint,mail_box text)
 returns text language plpgsql security invoker set search_path='' as $$
declare
 letter public.baba_mail_letters%rowtype;
begin
 if m is null or m='' or letter_id is null or letter_id<=0 then return 'missing'; end if;
 if mail_box='inbox' then
  -- Serialize with claims. A retry after a lost response is harmless.
  select * into letter from public.baba_mail_letters where id=letter_id and recipient=m for update;
  if not found then return 'missing'; end if;
  if letter.claimed_at is null and (letter.items<>'[]'::jsonb or letter.coins>0) then return 'pending'; end if;
  if letter.recipient_deleted_at is null then
   update public.baba_mail_letters set recipient_deleted_at=now() where id=letter_id and recipient=m;
  end if;
 elsif mail_box='sent' then
  update public.baba_mail_letters set sender_deleted_at=now()
    where id=letter_id and sender=m and sender_deleted_at is null;
  if not found and not exists(select 1 from public.baba_mail_letters where id=letter_id and sender=m)
   then return 'missing'; end if;
 else return 'missing';
 end if;
 return 'deleted';
end $$;

revoke all on function public.baba_mail_delete(text,bigint,text) from public,anon,authenticated;
grant execute on function public.baba_mail_delete(text,bigint,text) to service_role;
