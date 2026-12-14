-- Temporary maintenance. Keep lobby checks, party records, attempts and rewards intact.
-- Restore by removing the false gate, retaining the original KST hours.
CREATE OR REPLACE FUNCTION baba_raid.admission_open(instant timestamp with time zone)
RETURNS boolean
LANGUAGE sql
STABLE STRICT
SET search_path TO ''
AS $function$
  SELECT false AND (extract(hour FROM instant AT TIME ZONE 'Asia/Seoul')::int BETWEEN 12 AND 21)
$function$;
