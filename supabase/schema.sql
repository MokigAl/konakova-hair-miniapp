-- Run in Supabase SQL Editor. Create a private bucket named client-hair-photos separately.
create extension if not exists pgcrypto;
create table if not exists public.profiles(
 id uuid primary key default gen_random_uuid(),
 telegram_id text unique not null,
 telegram_username text,
 name text,
 phone text,
 created_at timestamptz not null default now()
);
create table if not exists public.services(
 id uuid primary key default gen_random_uuid(),
 title text not null, description text not null default '',
 price_label text not null default 'По запросу',
 duration_label text not null default '',
 active boolean not null default true,
 sort_order int not null default 0,
 created_at timestamptz not null default now()
);
create table if not exists public.posts(
 id uuid primary key default gen_random_uuid(),
 kind text not null default 'NEWS',
 title text not null, body text not null default '',
 published boolean not null default false,
 published_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.loyalty_tiers(
 id uuid primary key default gen_random_uuid(),
 name text unique not null,
 discount_percent int not null default 0 check(discount_percent between 0 and 100),
 visits_required int not null default 0,
 sort_order int not null default 0
);
create table if not exists public.loyalty_members(
 telegram_id text primary key,
 tier_id uuid references public.loyalty_tiers(id),
 visits int not null default 0,
 updated_at timestamptz not null default now()
);
create table if not exists public.booking_requests(
 id bigint generated always as identity primary key,
 telegram_id text not null,
 telegram_username text,
 name text not null, phone text not null, service text not null,
 history text not null, henna text, toners text, procedures text,
 darkened text, hair_condition text, desired_result text not null,
 contact_time text, comment text, photo_paths text[] not null default '{}',
 status text not null default 'new' check(status in ('new','reviewing','accepted','rejected','completed')),
 created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.posts enable row level security;
alter table public.loyalty_tiers enable row level security;
alter table public.loyalty_members enable row level security;
alter table public.booking_requests enable row level security;
-- All writes/reads in this starter go through the server using service role.
-- Do NOT expose service-role key in the browser. No anon policies are intentionally added.
insert into public.services(title,description,price_label,duration_label,sort_order)
select v.* from (values
 ('Сложное окрашивание','Индивидуальная техника и подбор оттенка.','от 12 000 ₽','4–6 часов',1),
 ('Выход из тёмного','Поэтапная работа с историей волос и тест-прядью.','от 15 000 ₽','5–8 часов',2),
 ('Тонирование','Обновление оттенка и блеска.','от 5 000 ₽','2–3 часа',3),
 ('Уход для волос','Восстановление и поддержка качества волос.','от 4 000 ₽','1–2 часа',4)
) v(title,description,price_label,duration_label,sort_order)
where not exists(select 1 from public.services);
insert into public.loyalty_tiers(name,discount_percent,visits_required,sort_order)
select * from (values ('NEW',0,0,0),('SILVER',5,3,1),('GOLD',10,7,2),('BLACK',15,12,3)) v
where not exists(select 1 from public.loyalty_tiers);