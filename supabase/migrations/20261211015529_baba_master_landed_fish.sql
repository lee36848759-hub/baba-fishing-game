-- Use the same landed catches as the journal, including the second fish on a double hit.
create or replace view public.baba_masters as
select p.member_id, p.location
from public.baba_landed_fish as p
join public.baba_catalog as catalog using (location, species)
group by p.member_id, p.location
having count(distinct p.species) = (
  select count(*)
  from public.baba_catalog as required
  where required.location = p.location
);
