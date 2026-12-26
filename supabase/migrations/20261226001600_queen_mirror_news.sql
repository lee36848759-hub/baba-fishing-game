-- Match both independent Lv.115 rolls. Only exact unmodified stock keys
-- can be announced or used to fill a request for the mirror family.
DO $mirror$
DECLARE
  mirror_key CONSTANT text := 'queenMirror_([12][0-9]|30)_([12][0-9]|30)';
  src text;
  marker text;
  replacement text;
BEGIN
  PERFORM pg_catalog.set_config('lock_timeout','4s',true);

  -- Extend the existing landing receipt trigger without changing its grants.
  src := pg_get_functiondef('public.baba_kingdom_news()'::regprocedure);
  marker := $old$OR drops.item ~ '^(crystalTiara|raulRing|museNecklace)_([5-9]|1[1-5])$'$old$;
  replacement := marker || format($news$
    OR (p.location='crystalCastle' AND drops.item ~ %L)$news$, '^'||mirror_key||'$');
  IF strpos(src,replacement)=0 THEN
    IF cardinality(string_to_array(src,marker))<>2 OR strpos(src,'queenMirror')<>0 THEN
      RAISE EXCEPTION 'Unexpected Crystal Castle news filter';
    END IF;
    EXECUTE replace(src,marker,replacement);
  END IF;

  -- Keep the original grade, exact match, balance and availability checks.
  -- The seller's roll is transferred unchanged, including both numeric options.
  src := pg_get_functiondef('public.baba_market_request_trade(text,text,bigint,jsonb,text,uuid,uuid,text,text,bigint,bigint)'::regprocedure);
  marker := $old$req.item !~ '^want_(rod|reel|fusionRod|fusionReel|crystalRod|crystalReel|mobidonReel|obsidianRod)_[SABC]$'$old$;
  replacement := marker || format($trade$
      and not (req.item='want_queenMirror' and item_key ~ %L)$trade$, '^'||mirror_key||'$');
  IF strpos(src,replacement)=0 THEN
    IF cardinality(string_to_array(src,marker))<>2 OR strpos(src,'queenMirror')<>0 THEN
      RAISE EXCEPTION 'Unexpected mirror purchase request validation rule';
    END IF;
    EXECUTE replace(src,marker,replacement);
  END IF;

  -- Accessory listings include forged and researched copies. The category
  -- must be applied before pagination for both sale and request boards.
  src := pg_get_functiondef('public.baba_market_board(text,text,text,text[],text[],integer)'::regprocedure);
  marker := 'when item=any(accessory_keys)';
  replacement := marker || format($board$
    or item='want_queenMirror' or item ~ %L$board$, '^(forge[1-7]_)?(lab_)?'||mirror_key||'$');
  IF strpos(src,replacement)=0 THEN
    IF cardinality(string_to_array(src,marker))<>2 OR strpos(src,'queenMirror')<>0 THEN
      RAISE EXCEPTION 'Unexpected mirror market category rule';
    END IF;
    EXECUTE replace(src,marker,replacement);
  END IF;
END;
$mirror$;
