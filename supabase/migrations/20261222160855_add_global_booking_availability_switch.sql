create table if not exists public.booking_settings (
  setting_key text primary key check (setting_key = 'global'),
  booking_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by text
);
alter table public.booking_settings enable row level security;
revoke all on table public.booking_settings from anon, authenticated;
grant select, insert, update on public.booking_settings to service_role;
insert into public.booking_settings (setting_key, booking_enabled)
values ('global', true)
on conflict (setting_key) do nothing;
