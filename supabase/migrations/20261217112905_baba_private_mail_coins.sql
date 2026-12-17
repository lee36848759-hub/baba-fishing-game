-- A private attachment is funded by the sender. Both client generations
-- can use the same endpoint, including existing calls without p_coins.
alter table public.baba_mail_letters
 drop constraint baba_mail_admin_rewards,
 add constraint baba_mail_nonnegative_coins check (coins>=0);

-- Replace the old signature atomically, avoiding overlapping RPC defaults.
drop function public.baba_mail_transfer(text,text,bigint,jsonb,uuid,text,text,jsonb,bigint,bigint);
create function public.baba_mail_transfer(
 m text, n text, rev bigint, profile_body jsonb, rid uuid, target_nick text,
 memo text, parts jsonb, claim_id bigint, reply_id bigint default null,
 p_coins integer default 0
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 letter public.baba_mail_letters%rowtype;
 profile public.baba_rpg_profiles%rowtype;
 balance bigint;
 hero text; c jsonb; bag jsonb; wear jsonb;
 recipient_id text; matches integer;
 item jsonb; k text; qty bigint; owned bigint; worn bigint;
 damaged jsonb; carried jsonb; packed jsonb:='[]'::jsonb;
 keys_seen text[]:='{}';
begin
 if m is null or m='' then raise exception '게임 계정을 확인해 주세요.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(m,311));
 if claim_id is not null then
  select * into letter from public.baba_mail_letters where id=claim_id and recipient=m for update;
  if not found then raise exception '받은 우편을 찾지 못했습니다.'; end if;
  if letter.claimed_at is not null then return to_jsonb(letter); end if;
  if letter.items='[]'::jsonb and letter.coins=0 then raise exception '첨부된 코인이나 아이템이 없습니다.'; end if;
  parts:=letter.items;
 else
  if rid is null then raise exception '발송 요청을 확인해 주세요.'; end if;
  select * into letter from public.baba_mail_letters where sender=m and request_id=rid;
  if found then
   -- Check the original receipt before inventory, balance or revision checks.
   if letter.coins is distinct from p_coins or letter.recipient_name is distinct from btrim(target_nick)
      or letter.message is distinct from memo or parts is distinct from
       (select coalesce(jsonb_agg(value-'wear' order by ord),'[]'::jsonb)
          from jsonb_array_elements(letter.items) with ordinality x(value,ord))
    then raise exception '이미 사용된 발송 요청입니다. 보낸 우편을 확인해 주세요.'; end if;
   return to_jsonb(letter);
  end if;
  if p_coins is null or p_coins<0 then raise exception '보낼 코인 수량을 확인해 주세요.'; end if;
  if memo is null or char_length(memo)>500 or jsonb_typeof(parts) is distinct from 'array'
     or jsonb_array_length(parts)>5 or (btrim(memo)='' and parts='[]'::jsonb and p_coins=0)
   then raise exception '메시지, 코인, 아이템 중 하나를 추가해 주세요.'; end if;
  select count(*),min(member_id) into matches,recipient_id from public.baba_rpg_member_names
   where nickname=btrim(target_nick);
  if matches<>1 then raise exception '받는 분의 게임 닉네임을 다시 확인해 주세요.'; end if;
  -- A nickname used in an old letter may now belong to someone else.
  if reply_id is not null and not exists(
    select 1 from public.baba_mail_letters where id=reply_id and recipient=m and sender=recipient_id and broadcast_id is null
  ) then raise exception '보낸 분의 닉네임이 변경되었습니다. 받는 분을 다시 선택해 주세요.'; end if;
  if recipient_id=m then raise exception '자신에게는 우편을 보낼 수 없습니다.'; end if;
  if not exists(select 1 from public.baba_rpg_profiles where member_id=recipient_id and state->>'active' is not null)
   then raise exception '아직 캐릭터가 없는 회원입니다.'; end if;
 end if;
 select * into profile from public.baba_rpg_profiles where member_id=m for update;
 if not found or profile.revision is distinct from rev or profile.state->>'active' is distinct from profile_body->>'active'
  then raise exception 'RPG_CONFLICT'; end if;
 hero:=profile_body->>'active';
 c:=profile_body#>array['crew',hero];
 if hero is null or c is null then raise exception '먼저 캐릭터를 선택해 주세요.'; end if;
 -- Mirror RPG.poolInventory for legacy profiles. Check the locked account's
 -- total before moving a single coin, including any unpooled balance.
 if (claim_id is null and p_coins>0) or (claim_id is not null and letter.coins>0) then
  select coalesce(sum((h.value->>'coins')::bigint),0) + coalesce((profile.state->>'pendingCoins')::bigint,0)
    into balance from jsonb_each(profile.state->'crew') h;
  if balance<>coalesce((c->>'coins')::bigint,0) then raise exception 'RPG_CONFLICT'; end if;
  if claim_id is null then
   if balance<p_coins then raise exception '보유 코인이 부족합니다.'; end if;
   balance:=balance-p_coins;
  else
   if balance>9007199254740991-letter.coins then raise exception '보유 코인 범위를 초과했습니다.'; end if;
   balance:=balance+letter.coins;
  end if;
  c:=jsonb_set(c,'{coins}',to_jsonb(balance));
 end if;
 bag:=coalesce(c->'bag','{}');wear:=coalesce(c->'wornStock','{}');
 for item in select value from jsonb_array_elements(parts) loop
  k:=item->>'id';qty:=(item->>'qty')::bigint;
  if nullif(k,'') is null or k='j0' or k=any(keys_seen) or coalesce(qty,0)<1 or qty>9007199254740991
   then raise exception '첨부 아이템과 수량을 확인해 주세요.'; end if;
  keys_seen:=array_append(keys_seen,k);
  owned:=coalesce((bag->>k)::bigint,0);
  damaged:=coalesce(wear->k,'[]');
  if claim_id is null then
   if profile_body#>>array['tradeLocks',k]='true' then raise exception '거래 잠금을 해제한 뒤 보내 주세요.'; end if;
   select count(*) into worn from jsonb_each(profile_body->'crew') h,
    lateral jsonb_array_elements_text(jsonb_build_array(h.value->'rod',h.value->'reel',h.value->'jig',
      h.value->'hat',h.value->'shirt',h.value->'shirt2',h.value->'pants',h.value->'boots')||coalesce(h.value->'slots','[]')) as eq(part)
    where eq.part=k;
   if owned-worn<qty then raise exception '착용 중인 장비를 제외한 수량을 확인해 주세요.'; end if;
   carried:='[]'::jsonb;
   if jsonb_array_length(damaged)>0 then
    select coalesce(jsonb_agg(a order by pos) filter(where pos<=qty),'[]'),
           coalesce(jsonb_agg(a order by pos) filter(where pos>qty),'[]')
       into carried,damaged from jsonb_array_elements(damaged) with ordinality x(a,pos);
    wear:=jsonb_set(wear,array[k],damaged);
   end if;
   packed:=packed||jsonb_build_array(jsonb_build_object('id',k,'qty',qty,'wear',carried));
   owned:=owned-qty;
  else
   if owned>9007199254740991-qty then raise exception '보유 수량 범위를 초과했습니다.'; end if;
   owned:=owned+qty;
   if jsonb_array_length(item->'wear')>0 then
    wear:=jsonb_set(wear,array[k],damaged||(item->'wear'));
   end if;
  end if;
  bag:=jsonb_set(bag,array[k],to_jsonb(owned));
 end loop;
 if claim_id is null then
  insert into public.baba_mail_letters(sender,recipient,sender_name,recipient_name,request_id,message,items,coins)
   values(m,recipient_id,n,btrim(target_nick),rid,memo,packed,p_coins) returning * into letter;
 else
  update public.baba_mail_letters set read_at=coalesce(read_at,now()),claimed_at=now()
   where id=claim_id and recipient=m returning * into letter;
 end if;
 if parts<>'[]'::jsonb or letter.coins>0 then
  c:=c||jsonb_build_object('bag',bag,'wornStock',wear);
  update public.baba_rpg_profiles set state=jsonb_set(profile_body,array['crew',hero],c),revision=revision+1 where member_id=m;
 end if;
 return to_jsonb(letter);
end;
$$;

revoke execute on function public.baba_mail_transfer(text,text,bigint,jsonb,uuid,text,text,jsonb,bigint,bigint,integer)
 from public,anon,authenticated;
grant execute on function public.baba_mail_transfer(text,text,bigint,jsonb,uuid,text,text,jsonb,bigint,bigint,integer)
 to service_role;
