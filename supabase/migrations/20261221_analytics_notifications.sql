-- KONAKOVA HAIR: compatibility and analytics migration
-- Run once in Supabase SQL Editor. Safe to re-run.
create extension if not exists pgcrypto;
alter table public.services add column if not exists photo_paths text[] not null default '{}';
alter table public.loyalty_members add column if not exists card_number text;
alter table public.booking_requests
 add column if not exists telegram_username text,
 add column if not exists city text not null default 'Саранск',
 add column if not exists preferred_date date,
 add column if not exists scheduled_at timestamptz,
 add column if not exists scheduled_end_at timestamptz,
 add column if not exists photo_paths text[] not null default '{}',
 add column if not exists reference_photo_paths text[] not null default '{}',
 add column if not exists reminder_24h_sent boolean not null default false,
 add column if not exists reminder_2h_sent boolean not null default false,
 add column if not exists loyalty_visit_counted boolean not null default false;
alter table public.booking_requests drop constraint if exists booking_requests_status_check;
alter table public.booking_requests add constraint booking_requests_status_check check(status in ('new','reviewing','accepted','rejected','completed','cancelled'));
create table if not exists public.availability_blocks(
 id uuid primary key default gen_random_uuid(),city text not null,start_at timestamptz not null,end_at timestamptz not null,
 all_day boolean not null default false,note text not null default '',created_by text,created_at timestamptz not null default now(),
 constraint availability_blocks_valid_range check(end_at>start_at)
);
create index if not exists availability_blocks_city_range_idx on public.availability_blocks(city,start_at,end_at);
create table if not exists public.stories(
 id uuid primary key default gen_random_uuid(),title text not null default '',body text not null default '',
 action_label text,action_url text,folder text,media_path text not null,media_type text not null default 'image',
 published boolean not null default true,created_at timestamptz not null default now(),expires_at timestamptz
);
create table if not exists public.story_views(
 story_id uuid not null references public.stories(id) on delete cascade,telegram_id text not null,
 viewed_at timestamptz not null default now(),primary key(story_id,telegram_id)
);
create table if not exists public.app_views(
 id uuid primary key default gen_random_uuid(),viewer_key text not null,telegram_id text,
 viewed_on date not null default (now() at time zone 'Europe/Moscow')::date,created_at timestamptz not null default now(),
 unique(viewer_key,viewed_on)
);
create index if not exists app_views_viewed_on_idx on public.app_views(viewed_on);
alter table public.availability_blocks enable row level security;
alter table public.stories enable row level security;
alter table public.story_views enable row level security;
alter table public.app_views enable row level security;
insert into storage.buckets(id,name,public) values
 ('client-hair-photos','client-hair-photos',false),('public-media','public-media',true)
on conflict(id) do nothing;
