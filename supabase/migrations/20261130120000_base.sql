-- Base: extensions, enums, private helper schema, shared trigger functions.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.unit_type as enum ('g', 'kg', 'ml', 'l', 'piece', 'pack', 'bag', 'tin');
create type public.enquiry_type as enum ('single', 'list');
create type public.enquiry_status as enum ('new', 'contacted', 'closed');
create type public.offer_link_type as enum ('none', 'product', 'category');
create type public.reminder_status as enum ('pending', 'paid');
create type public.admin_role as enum ('owner', 'staff');

-- ---------------------------------------------------------------------------
-- Private schema: helpers used by RLS policies and cron jobs.
-- Not exposed through the Data API (only `public` is), so these can't be
-- called as RPCs, but policies evaluated for anon/authenticated can use them.
-- ---------------------------------------------------------------------------
create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

-- Keep updated_at current on every UPDATE.
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- "Today" in the shop's time zone (offers start/end on local dates).
create or replace function private.shop_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Kolkata')::date;
$$;

grant execute on function private.shop_today() to anon, authenticated, service_role;
