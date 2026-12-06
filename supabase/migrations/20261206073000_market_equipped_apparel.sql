do $migration$
declare
  definition text := pg_get_functiondef('public.baba_market_trade(text,text,bigint,jsonb,text,uuid,uuid,text,bigint,bigint,text,boolean)'::regprocedure);
  old_slots text := $$jsonb_build_array(h.value->'rod',h.value->'reel',h.value->'jig')$$;
  all_slots text := $$jsonb_build_array(h.value->'rod',h.value->'reel',h.value->'jig',h.value->'shirt',h.value->'pants')$$;
begin
  if strpos(definition, old_slots) = 0 then raise exception 'Unexpected market equipment layout'; end if;
  execute replace(definition, old_slots, all_slots);
end
$migration$;
