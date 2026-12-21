-- Harden the trigger function against mutable search_path resolution.
alter function public.assign_loyalty_card_number() set search_path = public, pg_temp;
