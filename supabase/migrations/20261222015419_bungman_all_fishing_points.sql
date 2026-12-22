-- Timed ocean casts can be free during Bungman. Keep all replay and catch checks.
set local lock_timeout = '3s';
alter table public.baba_game_plays_v3
  drop constraint baba_ocean_batch_check,
  add constraint baba_ocean_batch_check check (
      case when location <> 'oceanLight' then ocean_catches is null and ocean_kg is null
           when second_fish is not null then false
           when caught_at is null then ocean_catches is null and ocean_kg is null
           else ocean_catches is not null and jsonb_typeof(ocean_catches)='array'
             and jsonb_array_length(ocean_catches)>=5 and ocean_kg is not null and ocean_kg>0
             and caught_at>=started_at+interval '90 seconds' end
    );
