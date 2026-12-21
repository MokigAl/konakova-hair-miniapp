-- Serialize overlapping slot creation and prevent accepted appointments from overlapping.
create extension if not exists btree_gist with schema extensions;

alter table public.booking_slots
  add constraint booking_slots_no_overlapping_intervals
  exclude using gist (
    city with =,
    tstzrange(start_at, end_at, '[)') with &&
  );

alter table public.booking_requests
  add constraint booking_requests_no_overlapping_accepted_times
  exclude using gist (
    city with =,
    tstzrange(scheduled_at, scheduled_end_at, '[)') with &&
  )
  where (status = 'accepted' and scheduled_at is not null and scheduled_end_at is not null);
