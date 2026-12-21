alter table public.services
  add column if not exists base_price numeric(12,2),
  add column if not exists discount_percent numeric(5,2) not null default 0,
  add column if not exists promo_label text not null default '',
  add column if not exists promo_start_at date,
  add column if not exists promo_end_at date,
  add column if not exists is_free boolean not null default false;

alter table public.services
  drop constraint if exists services_discount_percent_check;
alter table public.services
  add constraint services_discount_percent_check
  check (discount_percent >= 0 and discount_percent <= 100);

alter table public.services
  drop constraint if exists services_base_price_check;
alter table public.services
  add constraint services_base_price_check
  check (base_price is null or base_price >= 0);

alter table public.services
  drop constraint if exists services_promo_dates_check;
alter table public.services
  add constraint services_promo_dates_check
  check (promo_start_at is null or promo_end_at is null or promo_end_at >= promo_start_at);
