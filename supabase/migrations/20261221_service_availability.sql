alter table public.services
  add column if not exists is_available boolean not null default true;

