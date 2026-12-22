-- Allow the full daily alley allowance in one purchase. The lottery stays at ten.
set local lock_timeout = '4s';
do $alley$
declare
  source_sql text := pg_get_functiondef(
    'public.baba_port_commit(text,text,bigint,jsonb,uuid,text,bigint,date,jsonb)'::regprocedure
  );
  old_check constant text := $before$if kind='tickets' then
  if quantity not between 1 and 10 then$before$;
  new_check constant text := $after$if kind='tickets' then
  if quantity not between 1 and 30
     or coalesce((body->>'ticketCount')::integer,0) not between quantity and 30 then$after$;
begin
  if strpos(source_sql, new_check) > 0 then return; end if;
  if strpos(source_sql, old_check) = 0 then
    raise exception 'Unexpected alley ticket validation in baba_port_commit';
  end if;
  execute replace(source_sql, old_check, new_check);
end
$alley$;
