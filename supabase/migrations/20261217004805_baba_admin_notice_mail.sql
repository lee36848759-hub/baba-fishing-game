-- Store one receipt per administrator request and one independently claimable
-- letter per game member. Ordinary mail can never mint coins.
create table public.baba_mail_broadcasts (
 id uuid primary key,
 admin_id text not null,
 sent_at timestamptz not null default now(),
 message text not null check (char_length(message)<=500),
 coins integer not null check (coins>=0),
 items jsonb not null check (jsonb_typeof(items)='array' and jsonb_array_length(items)<=5),
 total integer not null check (total>0),
 check (btrim(message)<>'' or coins>0 or items<>'[]'::jsonb)
);
alter table public.baba_mail_broadcasts enable row level security;
revoke all on table public.baba_mail_broadcasts from public,anon,authenticated;
grant select,insert on table public.baba_mail_broadcasts to service_role;

alter table public.baba_mail_letters
 add column broadcast_id uuid references public.baba_mail_broadcasts(id),
 add column coins integer not null default 0,
 drop constraint baba_mail_letters_check1,
 drop constraint baba_mail_letters_check2,
 add constraint baba_mail_has_content check (btrim(message)<>'' or items<>'[]'::jsonb or coins>0),
 add constraint baba_mail_claimed_reward check (claimed_at is null or
    (read_at is not null and (items<>'[]'::jsonb or coins>0))),
 add constraint baba_mail_admin_rewards check (coins>=0 and
    (broadcast_id is not null or coins=0));
create unique index baba_mail_one_per_member on public.baba_mail_letters(broadcast_id,recipient)
 where broadcast_id is not null;
drop index public.baba_mail_waiting;
create index baba_mail_waiting on public.baba_mail_letters(recipient)
 where read_at is null or (claimed_at is null and (items<>'[]'::jsonb or coins>0));

create or replace function public.baba_mail_pending(m text) returns boolean
 language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.baba_mail_letters
   where recipient=m and (read_at is null or (claimed_at is null and (items<>'[]'::jsonb or coins>0))))
$$;

-- Use the entire roster that backs the administrator's member list, including
-- members who have not created a hero yet. The preview exposes no identities.
create function public.baba_mail_audience() returns jsonb
 language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('total',count(*),'roster',
   encode(sha256(convert_to(coalesce(jsonb_agg(member_id order by member_id)::text,'[]'),'UTF8')),'hex'))
 from public.baba_rpg_member_names
$$;

create function public.baba_mail_broadcast(
 p_admin text,p_request uuid,p_roster text,p_message text,p_coins integer,p_items jsonb
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 receipt public.baba_mail_broadcasts%rowtype;
 preview jsonb; destinations jsonb; delivered integer; part jsonb;
 seen text[]:='{}';
begin
 if p_request is null or nullif(p_admin,'') is null then raise exception '관리자 계정을 확인해 주세요.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,312));
 select * into receipt from public.baba_mail_broadcasts where id=p_request;
 if found then
  if receipt.admin_id<>p_admin or receipt.message is distinct from p_message
     or receipt.coins is distinct from p_coins or receipt.items is distinct from p_items
   then raise exception '이미 사용된 발송 요청입니다. 공지를 다시 확인해 주세요.'; end if;
  return jsonb_build_object('total',receipt.total,'replayed',true);
 end if;
 if p_message is null or char_length(p_message)>500 or p_coins is null or p_coins<0
    or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)>5
    or (btrim(p_message)='' and p_coins=0 and p_items='[]'::jsonb)
  then raise exception '공지 내용과 보상을 확인해 주세요.'; end if;
 for part in select value from jsonb_array_elements(p_items) loop
  if jsonb_typeof(part->'id') is distinct from 'string' or part->>'id' in ('','j0')
     or part->>'id'=any(seen) or jsonb_typeof(part->'qty') is distinct from 'number'
     or part->>'qty' !~ '^[1-9][0-9]{0,9}$' or (part->>'qty')::bigint>2147483647
     or part->'wear' is distinct from '[]'::jsonb
   then raise exception '첨부 아이템과 수량을 확인해 주세요.'; end if;
  seen:=array_append(seen,part->>'id');
 end loop;

 -- Read the fingerprint and recipients in the same statement snapshot.
 select public.baba_mail_audience(),jsonb_agg(jsonb_build_object('id',member_id,'nickname',nickname))
 into preview,destinations from public.baba_rpg_member_names;
 if preview->>'roster' is distinct from p_roster or destinations is null then raise exception 'ROSTER_CHANGED'; end if;
 insert into public.baba_mail_broadcasts(id,admin_id,message,items,coins,total)
 values(p_request,p_admin,p_message,p_items,p_coins,(preview->>'total')::integer)
 returning * into receipt;
 -- A system sender keeps copies out of the administrator's private outbox.
 insert into public.baba_mail_letters(sender,recipient,sender_name,recipient_name,request_id,
                                     message,items,coins,broadcast_id,sent_at)
 select 'notice:'||p_request::text,d.id,'관리자',d.nickname,gen_random_uuid(),
        receipt.message,receipt.items,receipt.coins,receipt.id,receipt.sent_at
 from jsonb_to_recordset(destinations) as d(id text,nickname text);
 get diagnostics delivered=row_count;
 if delivered<>receipt.total then raise exception '전체 발송을 완료하지 못했습니다.'; end if;
 return jsonb_build_object('total',delivered,'replayed',false);
end;
$$;

revoke execute on function public.baba_mail_audience() from public,anon,authenticated;
revoke execute on function public.baba_mail_broadcast(text,uuid,text,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.baba_mail_audience() to service_role;
grant execute on function public.baba_mail_broadcast(text,uuid,text,text,integer,jsonb) to service_role;

-- Extend the existing one-time claim. Items, coins, profile revision and
-- the receipt are updated together, using the stored rewards only.
create or replace function public.baba_mail_transfer(
 m text, n text, rev bigint, profile_body jsonb, rid uuid, target_nick text,
 memo text, parts jsonb, claim_id bigint, reply_id bigint default null
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 letter public.baba_mail_letters%rowtype;
 profile public.baba_rpg_profiles%rowtype;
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
  if letter.items='[]'::jsonb and letter.coins=0 then raise exception '첨부된 아이템이 없습니다.'; end if;
  parts:=letter.items;
 else
  if rid is null then raise exception '발송 요청을 확인해 주세요.'; end if;
  select * into letter from public.baba_mail_letters where sender=m and request_id=rid;
  if found then return to_jsonb(letter); end if;
  if memo is null or char_length(memo)>500 or jsonb_typeof(parts) is distinct from 'array'
     or jsonb_array_length(parts)>5 or (btrim(memo)='' and parts='[]'::jsonb)
   then raise exception '메시지나 아이템을 추가해 주세요.'; end if;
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
  insert into public.baba_mail_letters(sender,recipient,sender_name,recipient_name,request_id,message,items)
   values(m,recipient_id,n,btrim(target_nick),rid,memo,packed) returning * into letter;
 else
  update public.baba_mail_letters set read_at=coalesce(read_at,now()),claimed_at=now()
   where id=claim_id and recipient=m returning * into letter;
 end if;
 if letter.coins>0 then
  if coalesce((c->>'coins')::bigint,0)>9007199254740991-letter.coins then
    raise exception '보유 코인 범위를 초과했습니다.';
  end if;
  c:=jsonb_set(c,'{coins}',to_jsonb(coalesce((c->>'coins')::bigint,0)+letter.coins));
 end if;
 if parts<>'[]'::jsonb or letter.coins>0 then
  c:=c||jsonb_build_object('bag',bag,'wornStock',wear);
  update public.baba_rpg_profiles set state=jsonb_set(profile_body,array['crew',hero],c),revision=revision+1 where member_id=m;
 end if;
 return to_jsonb(letter);
end;
$$;
