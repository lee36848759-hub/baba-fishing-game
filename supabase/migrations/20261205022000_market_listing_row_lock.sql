-- SELECT FOR UPDATE in market purchase and cancellation requires UPDATE on a column.
grant update (id) on table public.baba_market_listings to service_role;
