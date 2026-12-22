-- Point 28. The first entry is the solo boss, followed by the 50 Champion fish.
set local lock_timeout = '4s';

do $nasr$
declare
  roster constant text[] := array[
    '심해의 폭군 자하크',
    '맞바람날치', '비취물결만새기', '흰비단돛새치', '먹줄가다랑어', '뜬닻개복치',
    '은노날개다랑어', '주홍깃청새치', '굽은칼꼬치고기', '별점등불상어', '풍랑깃상어',
    '진주비매가오리', '쌍등잔홍어', '뇌운전기가오리', '청록깃가오리', '침묵잠상어',
    '석류빛금눈돔', '공작깃성대', '닻가시둑중개', '잿불쑤기미', '흑단이빨바리',
    '갈고리수염용어', '쇠고리늑대고기', '황동점실러캔스', '비단보꼼치', '은실갈치',
    '계피무늬갑오징어', '유리잔한치', '상아결앵무조개', '홍옥수염새우', '남보석나비성대',
    '서릿점등가시치', '나침반긴꼬리대구', '녹주석민태', '야경샛비늘치', '자줏빛종대구',
    '칠성톱니돔', '푸른심지송곳니', '금테도끼어', '항로등초롱아귀', '해무수염아귀',
    '핏빛댕기산갈치', '구리사슬장어', '황금띠리본장어', '찢긴돛늑대고기', '적신호송곳니',
    '그을음줄범상어', '파도턱백상어', '녹등심해아귀', '재바람날개치', '잔불긴턱아귀'
  ];
  location_check text;
  changes text[] := '{}';
  previous_sql text;
begin
  -- Keep the existing allowlist. Validate both constraints in one table scan.
  select pg_get_expr(conbin,conrelid) into strict location_check
    from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass
      and conname='baba_game_plays_v3_location_check' and contype='c';
  if strpos(location_check,quote_literal('nasrSea'))=0 then
    changes := array_append(changes, format(
      'drop constraint baba_game_plays_v3_location_check,
       add constraint baba_game_plays_v3_location_check check ((%s) or location=''nasrSea'')',
       location_check));
  end if;

  -- Bungman uses the same roster. Only regular fish can be paired.
  if not exists (select from pg_catalog.pg_constraint
    where conrelid='public.baba_game_plays_v3'::regclass and conname='baba_nasr_sea_species_check') then
    changes := array_append(changes, format(
      'add constraint baba_nasr_sea_species_check check (
         location<>''nasrSea'' or (
           (species=any(%1$L::text[])) is true and
           (species<>%2$L or (second_fish is null and length_cm between 4800 and 8000)) and
           (second_fish is null or (second_fish->>''name''=any(%3$L::text[])) is true)
         ))',roster,roster[1],roster[2:51]));
  end if;
  if cardinality(changes)>0 then
    execute 'alter table public.baba_game_plays_v3 ' || array_to_string(changes,', ');
  end if;

  -- The journal, admin completion and master views share this catalog.
  if not exists (select from public.baba_catalog where location='nasrSea') then
    previous_sql := rtrim(pg_get_viewdef('public.baba_catalog'::regclass,false),E'; \t\r\n');
    execute format(
      'create or replace view public.baba_catalog with (security_invoker=true) as
       %s union all select ''nasrSea''::text, unnest(%L::text[])',
       previous_sql,roster);
  end if;
  if cardinality(roster)<>51
     or (select count(*) from public.baba_catalog where location='nasrSea')<>51
     or (select count(distinct species) from public.baba_catalog where location='nasrSea')<>51
     or exists (select unnest(roster) except select species from public.baba_catalog where location='nasrSea') then
    raise exception 'Inconsistent nasrSea catalog';
  end if;
end $nasr$;

-- Nasr's necklace is accepted in the character's quest reward only.
-- Block all transfer/grant routes, including prefixed equipment IDs. No
-- triggers on profile writes: switching heroes legitimately changes bags.
do $transfers$
declare
  relation regclass;
  item_column text;
  rule text;
begin
  for relation,item_column in
    select * from (values
      ('public.baba_market_listings'::regclass,'item'),
      ('public.baba_market_buy_requests'::regclass,'item'),
      ('public.baba_auction_lots'::regclass,'item'),
      ('public.baba_rpg_member_grants'::regclass,'item_id'),
      ('public.baba_mail_letters'::regclass,'items'),
      ('public.baba_mail_broadcasts'::regclass,'items')
    ) as routes(target,col)
  loop
    if not exists (select from pg_catalog.pg_constraint
                    where conrelid=relation and conname='baba_nasr_bound_necklace') then
      rule := case when item_column='items' then
        $mail$not jsonb_path_exists(items, '$[*].id ? (@ like_regex "(^|_)nasrNecklace$")')$mail$
      else format('%I !~ ''(^|_)nasrNecklace$''',item_column) end;
      execute format('alter table %s add constraint baba_nasr_bound_necklace check (%s)',relation,rule);
    end if;
  end loop;
end $transfers$;
