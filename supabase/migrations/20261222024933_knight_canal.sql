-- Point 27. The first entry is the solo boss, followed by the 30 regular fish.
set local lock_timeout = '4s';

do $canal$
declare
  roster constant text[] := array[
    '거대 바다뱀',
    '회벽돌돔', '문장깃대돔', '녹청혹돔', '쇠못쥐치', '붉은술자리돔',
    '은갑방어', '사슬고등어', '수문정어리', '석궁날치', '흉갑돗돔',
    '회랑능성어', '보초붉바리', '방벽자바리', '파수종민어', '창끝성대',
    '철퇴쏠배감펭', '투구거북복', '석판가자미', '해자곰치', '쇠창살붕장어',
    '칼등갈치', '군기청새치', '검집흑새치', '원형방패노랑가오리', '톱날톱가오리',
    '수갑환도상어', '은빛수염상어', '성채닭새우', '녹슨갑옷꽃게', '수문장문어'
  ];
  location_check text;
  changes text[] := '{}';
  previous_sql text;
  -- Field order and inclusive bounds match canalItems in rpg/model.js.
  necklace constant text := 'pearlNecklace_([23][0-9]|40)_(1[0-9]|20)_([3-6][0-9]|70)_([34][0-9]|50)';
  ring constant text := 'ancientKnightRing_(1[5-9]|2[0-9]|3[0-5])_([7-9][0-9]|1[0-2][0-9]|130)_([23][0-9]|40)_(1[0-9]|20)_([5-9]|1[0-5])';
  helm constant text := 'overlordHelm_([23][0-9]|40)_(1[5-9]|2[0-9]|3[0-5])_([7-9][0-9]|1[0-2][0-9]|130)_(1[0-9]|20)_[1-3]_([23][0-9]|40)';
  belt constant text := 'serpentBelt_([23][0-9]|40)_(1[5-9]|2[0-9]|3[0-5])_(1[5-9]|2[0-9]|3[0-5])_(1[0-9]|20)_[2-5]';
  drops constant text := necklace||'|'||ring||'|'||helm;
  marker text;
  replacement text;
begin
  -- Keep the existing allowlist. Validate both constraints in one table scan.
  select pg_get_expr(conbin,conrelid) into strict location_check
    from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass
      and conname='baba_game_plays_v3_location_check' and contype='c';
  if strpos(location_check,quote_literal('knightCanal'))=0 then
    changes := array_append(changes, format(
      'drop constraint baba_game_plays_v3_location_check,
       add constraint baba_game_plays_v3_location_check check ((%s) or location=''knightCanal'')',
       location_check));
  end if;

  -- Bungman uses the same roster. Only regular fish can be paired.
  if not exists (select from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass and conname='baba_knight_canal_species_check') then
    changes := array_append(changes, format(
      'add constraint baba_knight_canal_species_check check (
         location<>''knightCanal'' or (
           (species=any(%1$L::text[])) is true and
           (second_fish is null or (species<>%2$L and (second_fish->>''name''=any(%3$L::text[])) is true))
         ))',roster,roster[1],roster[2:31]));
  end if;
  if cardinality(changes)>0 then
    execute 'alter table public.baba_game_plays_v3 ' || array_to_string(changes,', ');
  end if;

  -- The journal, admin completion and master views share this catalog.
  if not exists (select from public.baba_catalog where location='knightCanal') then
    previous_sql := rtrim(pg_get_viewdef('public.baba_catalog'::regclass,false),E'; \t\r\n');
    execute format(
      'create or replace view public.baba_catalog with (security_invoker=true) as
       %s union all select ''knightCanal''::text, unnest(%L::text[])',
       previous_sql,roster);
  end if;
  if cardinality(roster)<>31
     or (select count(*) from public.baba_catalog where location='knightCanal')<>31
     or (select count(distinct species) from public.baba_catalog where location='knightCanal')<>31
     or exists (select unnest(roster) except select species from public.baba_catalog where location='knightCanal') then
    raise exception 'Inconsistent knightCanal catalog';
  end if;

  -- Announce valid, unmodified rolls at this point. Leather is a material and
  -- the belt is crafted. Preserve the existing trigger and its grants.
  previous_sql := pg_get_functiondef('public.baba_kingdom_news()'::regprocedure);
  marker := $marker$OR drops.item ~ '^(guardianRing([3-5][0-9]|60)|knightBelt([5-9]|10))$'$marker$;
  replacement := marker||format($news$
    OR (p.location='knightCanal' AND drops.item ~ %L)$news$, '^('||drops||')$');
  if strpos(previous_sql,replacement)=0 then
    if strpos(previous_sql,marker)=0 or strpos(previous_sql,'pearlNecklace_')>0 then
      raise exception 'Unexpected kingdom drop validation rule';
    end if;
    execute replace(previous_sql,marker,replacement);
  end if;

  -- Family requests accept an unmodified roll from that exact family only.
  -- Keep the existing grade checks, stock validation and transfer of item_key.
  previous_sql := pg_get_functiondef('public.baba_market_request_trade(text,text,bigint,jsonb,text,uuid,uuid,text,text,bigint,bigint)'::regprocedure);
  marker := $marker$req.item !~ '^want_(rod|reel|fusionRod|fusionReel|crystalRod|crystalReel|mobidonReel|obsidianRod)_[SABC]$'$marker$;
  replacement := format($trade$(%s
      and not (req.item='want_'||split_part(item_key,'_',1) and item_key ~ %L))$trade$,
      marker,'^('||drops||'|'||belt||')$');
  if strpos(previous_sql,replacement)=0 then
    if strpos(previous_sql,marker)=0 or strpos(previous_sql,'pearlNecklace_')>0 then
      raise exception 'Unexpected market request validation rule';
    end if;
    execute replace(previous_sql,marker,replacement);
  end if;

  -- Dynamic accessory keys cannot all be enumerated in accessory_keys.
  -- The helm remains in the equipment category.
  previous_sql := pg_get_functiondef('public.baba_market_board(text,text,text,text[],text[],integer)'::regprocedure);
  marker := 'when item=any(accessory_keys) then';
  replacement := $board$when item=any(accessory_keys)
    or item in ('want_pearlNecklace','want_ancientKnightRing','want_serpentBelt')
    or item ~ '^(forge[1-7]_)?(lab_)?(serpentBelt|pearlNecklace|ancientKnightRing)_' then$board$;
  if strpos(previous_sql,replacement)=0 then
    if strpos(previous_sql,marker)=0 then
      raise exception 'Unexpected market board category rule';
    end if;
    execute replace(previous_sql,marker,replacement);
  end if;
end $canal$;
