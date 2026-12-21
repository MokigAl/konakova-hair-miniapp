-- Availability is now configured directly for each date through booking_slots.
-- Remove the legacy recurring schedule templates and month-opening switches.
drop table if exists public.schedule_templates;
drop table if exists public.booking_open_months;
drop table if exists public.availability_blocks;
