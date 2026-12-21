-- KONAKOVA HAIR: client ratings and reviews
create table if not exists public.reviews(
 id uuid primary key default gen_random_uuid(),
 booking_id text not null unique,
 telegram_id text not null,
 client_name text not null default 'Клиент',
 rating smallint not null check(rating between 1 and 5),
 comment text not null default '',
 published boolean not null default true,
 created_at timestamptz not null default now()
);
create index if not exists reviews_published_created_idx on public.reviews(published,created_at desc);
alter table public.reviews enable row level security;
