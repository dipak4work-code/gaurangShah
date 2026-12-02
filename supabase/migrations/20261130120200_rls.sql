-- Row Level Security. Rules:
--  * RLS on every table.
--  * anon (public site): SELECT only active catalog rows, current offers and
--    public shop settings. No INSERT/UPDATE/DELETE anywhere.
--  * Enquiries are inserted only by the server with the service-role key
--    (which bypasses RLS) after validation, Turnstile and rate limiting.
--  * admins (rows in admin_profiles): manage the catalog, offers, enquiries.
--    owner-only: delete products/categories, payment reminders, shop settings
--    changes, deleting enquiries (customer data deletion).

-- ---------------------------------------------------------------------------
-- Role helpers (SECURITY DEFINER so they can read admin_profiles under RLS)
-- ---------------------------------------------------------------------------
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_profiles where user_id = (select auth.uid())
  );
$$;

create or replace function private.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_profiles
    where user_id = (select auth.uid()) and role = 'owner'
  );
$$;

revoke execute on function private.is_admin() from public;
revoke execute on function private.is_owner() from public;
grant execute on function private.is_admin() to anon, authenticated, service_role;
grant execute on function private.is_owner() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
alter table public.shop_settings enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.enquiries enable row level security;
alter table public.enquiry_items enable row level security;
alter table public.offers enable row level security;
alter table public.payment_reminders enable row level security;
alter table public.admin_profiles enable row level security;
alter table public.rate_limit_events enable row level security;

-- ---------------------------------------------------------------------------
-- Defence in depth: anon has no write privileges at all, so even a policy
-- mistake can't let the public site write. Sequences likewise.
-- ---------------------------------------------------------------------------
revoke insert, update, delete, truncate, references, trigger
  on all tables in schema public from anon;
revoke usage, update on all sequences in schema public from anon;
alter default privileges in schema public
  revoke insert, update, delete, truncate, references, trigger on tables from anon;

-- Server-only tables: nothing for anon/authenticated (service role bypasses).
revoke all on public.rate_limit_events from anon, authenticated;

-- shop_settings: anon may read every column EXCEPT notification_email.
revoke select on public.shop_settings from anon;
grant select (
  id, singleton, shop_name_en, shop_name_gu, logo_path, address_en, address_gu, phone,
  whatsapp_number, email, working_hours, map_embed_url, map_lat, map_lng, fssai_number,
  gstin, about_en, about_gu, created_at, updated_at
) on public.shop_settings to anon;

-- ---------------------------------------------------------------------------
-- shop_settings
-- ---------------------------------------------------------------------------
create policy "shop_settings: public read"
  on public.shop_settings for select to anon, authenticated
  using (true);

create policy "shop_settings: owner update"
  on public.shop_settings for update to authenticated
  using ((select private.is_owner()))
  with check ((select private.is_owner()));

-- ---------------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------------
create policy "categories: public read active"
  on public.categories for select to anon, authenticated
  using (is_active or (select private.is_admin()));

create policy "categories: admin insert"
  on public.categories for insert to authenticated
  with check ((select private.is_admin()));

create policy "categories: admin update"
  on public.categories for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "categories: owner delete"
  on public.categories for delete to authenticated
  using ((select private.is_owner()));

-- ---------------------------------------------------------------------------
-- products (visible only when the product AND its category are active)
-- ---------------------------------------------------------------------------
create policy "products: public read active"
  on public.products for select to anon, authenticated
  using (
    (select private.is_admin())
    or (
      is_active
      and exists (
        select 1 from public.categories c
        where c.id = products.category_id and c.is_active
      )
    )
  );

create policy "products: admin insert"
  on public.products for insert to authenticated
  with check ((select private.is_admin()));

create policy "products: admin update"
  on public.products for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "products: owner delete"
  on public.products for delete to authenticated
  using ((select private.is_owner()));

-- ---------------------------------------------------------------------------
-- product_variants / product_images: follow the parent product's visibility
-- (the subquery on products is itself filtered by the products policy).
-- ---------------------------------------------------------------------------
create policy "product_variants: public read via product"
  on public.product_variants for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_variants.product_id));

create policy "product_variants: admin insert"
  on public.product_variants for insert to authenticated
  with check ((select private.is_admin()));

create policy "product_variants: admin update"
  on public.product_variants for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Removing a single variant is part of editing a product (staff allowed);
-- deleting the whole product is owner-only.
create policy "product_variants: admin delete"
  on public.product_variants for delete to authenticated
  using ((select private.is_admin()));

create policy "product_images: public read via product"
  on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_images.product_id));

create policy "product_images: admin insert"
  on public.product_images for insert to authenticated
  with check ((select private.is_admin()));

create policy "product_images: admin update"
  on public.product_images for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "product_images: admin delete"
  on public.product_images for delete to authenticated
  using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- offers: public sees active offers within their date range (shop time zone)
-- ---------------------------------------------------------------------------
create policy "offers: public read current"
  on public.offers for select to anon, authenticated
  using (
    (select private.is_admin())
    or (
      is_active
      and start_date <= (select private.shop_today())
      and end_date >= (select private.shop_today())
    )
  );

create policy "offers: admin insert"
  on public.offers for insert to authenticated
  with check ((select private.is_admin()));

create policy "offers: admin update"
  on public.offers for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "offers: admin delete"
  on public.offers for delete to authenticated
  using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- enquiries / enquiry_items: admin read + status/note updates; no API inserts
-- ---------------------------------------------------------------------------
create policy "enquiries: admin read"
  on public.enquiries for select to authenticated
  using ((select private.is_admin()));

create policy "enquiries: admin update"
  on public.enquiries for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "enquiries: owner delete"
  on public.enquiries for delete to authenticated
  using ((select private.is_owner()));

create policy "enquiry_items: admin read"
  on public.enquiry_items for select to authenticated
  using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- payment_reminders: owner only
-- ---------------------------------------------------------------------------
create policy "payment_reminders: owner all"
  on public.payment_reminders for all to authenticated
  using ((select private.is_owner()))
  with check ((select private.is_owner()));

-- ---------------------------------------------------------------------------
-- admin_profiles: each admin reads their own row; owner reads all.
-- Rows are created by the owner via SQL / dashboard (no API writes).
-- ---------------------------------------------------------------------------
create policy "admin_profiles: read own or owner"
  on public.admin_profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_owner()));
