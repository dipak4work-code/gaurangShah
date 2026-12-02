-- Core tables. uuid PKs, created_at/updated_at with trigger.

-- ---------------------------------------------------------------------------
-- shop_settings (exactly one row)
-- ---------------------------------------------------------------------------
create table public.shop_settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  shop_name_en text not null,
  shop_name_gu text,
  logo_path text,
  address_en text not null default '',
  address_gu text,
  phone text not null default '',
  -- E.164 without "+", e.g. 919876543210
  whatsapp_number text not null default '' check (whatsapp_number ~ '^([0-9]{10,15})?$'),
  email text,
  -- { "mon": {"open":"08:00","close":"21:00"} | null, ... "sun": ... }
  working_hours jsonb not null default '{}'::jsonb check (jsonb_typeof(working_hours) = 'object'),
  map_embed_url text,
  map_lat numeric(9, 6),
  map_lng numeric(9, 6),
  fssai_number text,
  gstin text,
  about_en text,
  about_gu text,
  -- Private: owner inbox for enquiry alerts. Not readable by anon (column grant).
  notification_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en text not null check (length(trim(name_en)) > 0),
  name_gu text,
  icon text, -- lucide icon name (kebab-case), mapped to a component in the UI
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index categories_sort_idx on public.categories (sort_order, name_en);

-- ---------------------------------------------------------------------------
-- products
-- ---------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category_id uuid not null references public.categories (id) on delete restrict,
  brand text,
  name_en text not null check (length(trim(name_en)) > 0),
  name_gu text,
  description_en text,
  description_gu text,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create index products_featured_idx on public.products (is_featured) where is_featured and is_active;
-- Search: ilike '%term%' on English name, Gujarati name and brand.
create index products_name_en_trgm on public.products using gin (name_en extensions.gin_trgm_ops);
create index products_name_gu_trgm on public.products using gin (name_gu extensions.gin_trgm_ops);
create index products_brand_trgm on public.products using gin (brand extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- product_variants
-- ---------------------------------------------------------------------------
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  label text not null check (length(trim(label)) > 0), -- e.g. "1 kg", "15 kg tin"
  quantity numeric(10, 3) not null check (quantity > 0),
  unit public.unit_type not null,
  price numeric(10, 2) not null check (price >= 0),
  in_stock boolean not null default true,
  price_updated_at timestamptz not null default now(),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, label)
);
create index product_variants_product_idx on public.product_variants (product_id, sort_order);

-- price_updated_at moves only when the price actually changes.
create or replace function private.touch_price_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.price is distinct from old.price then
    new.price_updated_at := now();
  else
    new.price_updated_at := old.price_updated_at;
  end if;
  return new;
end;
$$;

create trigger product_variants_price_updated_at
  before update on public.product_variants
  for each row execute function private.touch_price_updated_at();

-- ---------------------------------------------------------------------------
-- product_images
-- ---------------------------------------------------------------------------
create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  storage_path text not null, -- path inside the `products` bucket
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

-- ---------------------------------------------------------------------------
-- enquiries + enquiry_items (written only by the server, via service role)
-- ---------------------------------------------------------------------------
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  -- Short human-friendly number for WhatsApp messages: "enquiry #123".
  ref bigint generated always as identity unique,
  type public.enquiry_type not null,
  customer_name text not null check (length(trim(customer_name)) between 1 and 80),
  -- 10-digit Indian mobile, no country code.
  mobile text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  message text check (length(message) <= 1000),
  consent boolean not null check (consent),
  consent_at timestamptz not null default now(),
  locale text not null default 'gu' check (locale in ('gu', 'en')),
  status public.enquiry_status not null default 'new',
  owner_note text check (length(owner_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index enquiries_status_created_idx on public.enquiries (status, created_at desc);
create index enquiries_created_idx on public.enquiries (created_at desc);
create index enquiries_mobile_idx on public.enquiries (mobile);

create table public.enquiry_items (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  product_name_snapshot text not null,
  variant_label_snapshot text,
  qty integer not null default 1 check (qty between 1 and 999),
  price_snapshot numeric(10, 2) check (price_snapshot >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index enquiry_items_enquiry_idx on public.enquiry_items (enquiry_id);

-- ---------------------------------------------------------------------------
-- offers
-- ---------------------------------------------------------------------------
create table public.offers (
  id uuid primary key default gen_random_uuid(),
  title_en text not null check (length(trim(title_en)) > 0),
  title_gu text,
  image_path text, -- path inside the `offers` bucket
  link_type public.offer_link_type not null default 'none',
  link_id uuid, -- product or category id, depending on link_type
  start_date date not null,
  end_date date not null,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  check ((link_type = 'none') = (link_id is null))
);
create index offers_dates_idx on public.offers (start_date, end_date) where is_active;

-- ---------------------------------------------------------------------------
-- payment_reminders (owner only)
-- ---------------------------------------------------------------------------
create table public.payment_reminders (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  amount numeric(12, 2) not null check (amount >= 0),
  due_date date not null,
  note text,
  status public.reminder_status not null default 'pending',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'paid') = (paid_at is not null))
);
create index payment_reminders_due_idx on public.payment_reminders (due_date) where status = 'pending';

-- ---------------------------------------------------------------------------
-- admin_profiles: which auth users may use the admin panel
-- ---------------------------------------------------------------------------
create table public.admin_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  role public.admin_role not null default 'staff',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- rate_limit_events: enquiry throttling (server-only; keys are hashed)
-- ---------------------------------------------------------------------------
create table public.rate_limit_events (
  id bigint generated always as identity primary key,
  key text not null, -- e.g. "ip:<sha256>" or "mobile:<sha256>"
  created_at timestamptz not null default now()
);
create index rate_limit_events_key_idx on public.rate_limit_events (key, created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'shop_settings', 'categories', 'products', 'product_variants', 'product_images',
    'enquiries', 'enquiry_items', 'offers', 'payment_reminders', 'admin_profiles'
  ]
  loop
    execute format(
      'create trigger %1$s_updated_at before update on public.%1$I
         for each row execute function private.set_updated_at()', t);
  end loop;
end;
$$;
