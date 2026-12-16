-- Run after retiring bait gear in the server catalogue. The shared bag includes equipped copies.
do $retire$
declare
  run_id constant uuid := '217468d5-6a0a-46c2-815c-cf7c70b311d9';
  bait constant text := '^(forge[1-7]_)?(lab_)?(rod|reel)B([0-9]|[5-9]High)$';
  -- Former full store prices, including the five HIGH tiers per type.
  prices constant jsonb := '{
    "rodB0":1800,"rodB1":2800,"rodB2":4300,"rodB3":6500,"rodB4":9300,
    "rodB5":12800,"rodB6":17300,"rodB7":23300,"rodB8":30300,"rodB9":39800,
    "rodB5High":42984,"rodB6High":46168,"rodB7High":49352,"rodB8High":52536,"rodB9High":55720,
    "reelB0":1600,"reelB1":2600,"reelB2":4100,"reelB3":6300,"reelB4":9100,
    "reelB5":12600,"reelB6":17100,"reelB7":23100,"reelB8":30100,"reelB9":39600,
    "reelB5High":42768,"reelB6High":45936,"reelB7High":49104,"reelB8High":52272,"reelB9High":55440}';
  owners text[]; m text; p public.baba_rpg_profiles%rowtype;
  s jsonb; removed jsonb; h record; entry record; part text; path text[]; wallet text[];
  qty bigint; copies bigint; refund bigint; balance bigint;
  paid integer := 0; units bigint := 0; total bigint := 0;
begin
  -- Match the lock order of fishing, grants and two-party trades. Read current data after locking.
  select coalesce(array_agg(member_id order by member_id),'{}') into owners
    from public.baba_rpg_profiles where (state - 'trips')::text ~ '(rod|reel)B[0-9]';
  foreach m in array owners loop
    perform pg_advisory_xact_lock(hashtextextended(m,311));
  end loop;
  lock table public.baba_market_listings, public.baba_market_buy_requests in share mode;
  if exists (select from public.baba_market_listings where item ~ bait)
    or exists (select from public.baba_market_buy_requests where item ~ bait) then
    raise exception 'Outstanding bait market escrow must be settled first';
  end if;

  foreach m in array owners loop
    select * into strict p from public.baba_rpg_profiles where member_id=m for update;
    if exists (select from public.baba_rpg_receipts where member_id=m
      and action='retire_bait_v1' and request_id=run_id) then continue; end if;
    s := p.state; removed := '[]'; copies := 0; refund := 0;
    for entry in
      with containers(path, stock) as (
        values (array['pendingBag'],true), (array['tradeLocks'],false)
        union all
        select array['crew',k,f],f='bag' from jsonb_object_keys(s->'crew') as heroes(k)
          cross join (values ('bag'),('wornStock')) as fields(f)
      )
      select c.path || a.key as loc,c.stock,a.key,a.value from containers c
        cross join lateral jsonb_each(nullif(s #> c.path,'null')) a where a.key ~ bait
    loop
      if entry.stock then
        if jsonb_typeof(entry.value)<>'number' or entry.value::text !~ '^[0-9]+$' then
          raise exception 'Invalid bait quantity';
        end if;
        qty := entry.value::bigint;
        copies := copies + qty;
        refund := refund + qty * (prices->>regexp_replace(entry.key,'^(forge[1-7]_)?(lab_)?',''))::bigint;
      end if;
      removed := removed || jsonb_build_array(jsonb_build_array(entry.loc,entry.value));
      s := s #- entry.loc;
    end loop;
    for h in select * from jsonb_each(s->'crew') loop
      foreach part in array array['rod','reel'] loop
        if h.value->>part ~ bait then
          path := array['crew',h.key];
          removed := removed || jsonb_build_array(jsonb_build_array(path, jsonb_build_object(
            part,h.value->part,'condition',h.value->'condition','starterCondition',h.value->'starterCondition')));
          s := jsonb_set(s,path || array[part],'null');
          s := jsonb_set(s,path || array['condition'],coalesce(s#>(path || array['condition']),'{}') ||
            jsonb_build_object(part,coalesce((h.value#>>array['starterCondition',part])::int,100)));
          s := s #- (path || array['starterCondition',part]);
        end if;
      end loop;
      foreach part in array array['previousStaffGear','previousElectricGear'] loop
        for entry in select * from jsonb_array_elements_text(nullif(h.value->part,'null')) with ordinality where value ~ bait loop
          path := array['crew',h.key,part,(entry.ordinality-1)::text];
          removed := removed || jsonb_build_array(jsonb_build_array(path,entry.value));
          s := jsonb_set(s,path,'null');
        end loop;
      end loop;
    end loop;
    if s = p.state then continue; end if;
    wallet := case when (s->>'active') is not null and jsonb_typeof(s#>array['crew',s->>'active'])='object'
      then array['crew',s->>'active','coins'] else array['pendingCoins'] end;
    balance := coalesce((s#>>wallet)::bigint,0);
    if refund is null or balance+refund > 9007199254740991 then raise exception 'Invalid refund'; end if;
    if refund>0 then
      s := jsonb_set(s,wallet,to_jsonb(balance+refund));
      paid := paid+1; units := units+copies; total := total+refund;
    end if;
    if coalesce((s#>>wallet)::bigint,0)-balance<>refund
       or (s->'trips') is distinct from (p.state->'trips') then raise exception 'Bait settlement check failed'; end if;
    insert into public.baba_rpg_receipts(member_id,action,request_id,result)
      values(m,'retire_bait_v1',run_id,jsonb_build_object('revision',p.revision,'wallet',wallet,
        'before',balance,'copies',copies,'refund',refund,'removed',removed));
    update public.baba_rpg_profiles set state=s,revision=p.revision+1
      where member_id=m and revision=p.revision;
    if not found then raise exception 'RPG_CONFLICT'; end if;
  end loop;
  if paid>0 and (paid,units,total) <> (4,6,96200) then
    raise exception 'Recheck bait inventory before settling: % accounts, % copies, % coins',paid,units,total;
  end if;
end;
$retire$;
