create table if not exists public.booking_slots (
 id uuid primary key default gen_random_uuid(),
 city text not null check (city in ('Москва','Саранск')),
 start_at timestamptz not null,
 end_at timestamptz not null,
 status text not null default 'available' check (status in ('available','booked')),
 booking_request_id bigint unique references public.booking_requests(id) on delete set null,
 created_by text,
 created_at timestamptz not null default now(),
 constraint booking_slots_valid_interval check (end_at > start_at)
);
alter table public.booking_requests
 add column if not exists slot_id uuid unique references public.booking_slots(id) on delete set null;
create index if not exists booking_slots_city_start_idx on public.booking_slots(city,start_at);
create index if not exists booking_slots_status_start_idx on public.booking_slots(status,start_at);
alter table public.booking_slots enable row level security;
