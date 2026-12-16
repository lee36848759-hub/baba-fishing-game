-- Keep the historical five-fish rows and any still-open v1 trips valid.
-- Only the server's saved ticket determines the goal for a new timed trip.
do $migration$
declare
  definition text := pg_get_functiondef('public.baba_dark_finish(text,bigint,jsonb,uuid,jsonb)'::regprocedure);
  prior text := $old$won is distinct from (not abandoned and landed>=5)$old$;
  updated text := $new$won is distinct from (not abandoned and landed >=
      (case when pending #>> '{dark,v}' = '2' then 6 else 5 end))$new$;
begin
  if cardinality(string_to_array(definition, prior)) <> 2 then
    raise exception 'Unexpected dark fishing settlement rule';
  end if;
  -- CREATE OR REPLACE preserves the existing service-role-only privileges.
  execute replace(definition, prior, updated);
end
$migration$;
