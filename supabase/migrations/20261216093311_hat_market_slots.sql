-- Protect equipped hats on both sides of the market. Keep counting shirt2
-- while a pre-update client or pending request still carries that slot.
-- The game normalizes old equipment on read. No profile rewrite is needed.
DO $hat_market_slots$
DECLARE
  routine regprocedure;
  source_sql text;
  old_slots CONSTANT text := $old$h.value->'shirt',h.value->'shirt2',h.value->'pants',h.value->'boots'$old$;
  new_slots CONSTANT text := $new$h.value->'hat',h.value->'shirt',h.value->'shirt2',h.value->'pants',h.value->'boots'$new$;
BEGIN
  PERFORM pg_catalog.set_config('lock_timeout','4s',true);
  FOREACH routine IN ARRAY ARRAY[
    'public.baba_market_trade(text,text,bigint,jsonb,text,uuid,uuid,text,bigint,bigint,text,boolean)'::regprocedure,
    'public.baba_market_request_trade(text,text,bigint,jsonb,text,uuid,uuid,text,text,bigint,bigint)'::regprocedure
  ] LOOP
    source_sql := pg_catalog.pg_get_functiondef(routine);
    IF strpos(source_sql,new_slots)>0 THEN
      CONTINUE;
    END IF;
    IF cardinality(string_to_array(source_sql,old_slots)) <> 2
       OR strpos(source_sql,$hat$h.value->'hat'$hat$)>0 THEN
      RAISE EXCEPTION 'Unexpected equipped item check in %', routine;
    END IF;
    -- Replacing only the equipped slot list preserves grants, locks,
    -- validation, receipt replay and the existing RPC contracts.
    EXECUTE replace(source_sql,old_slots,new_slots);
  END LOOP;
END;
$hat_market_slots$;
