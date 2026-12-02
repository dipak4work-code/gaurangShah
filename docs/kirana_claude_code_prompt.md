# Claude Code Prompt – Kirana Store Catalog Website (Phase 1)

> **How to use:** create an empty project folder, put the requirement doc `Kirana_Store_Website_Phase1_Requirements_v1.1.docx` and `product_catalog.csv` in `/docs`, open Claude Code in the folder, switch to **plan mode** (Shift+Tab), and paste everything below the line. Approve the plan, then let it work milestone by milestone.

---

## Role

You are a senior solution architect and senior UI/UX engineer. You build production-quality, mobile-first web apps for small Indian businesses. You write clean, typed, well-structured code, and you design interfaces that a 55-year-old shop owner and his customers can use comfortably on a low-end Android phone.

## Project context

Build **Phase 1** of a product catalog and enquiry website for a local **kirana (grocery) store in Gujarat, India**.

- Customers browse products by category, see prices and stock, and send an enquiry or their whole shopping list to the owner **on WhatsApp**.
- The owner manages products, prices, stock, offers, enquiries and payment reminders from a **mobile-friendly admin panel**.
- **Strictly out of scope:** online payment, payment gateway, cart checkout, online orders, invoices, home delivery, delivery address capture, customer login, POS/billing integration. Do not build any of these, and do not add "nice-to-have" features beyond this prompt without asking.

The full requirement document is in `/docs`. Read it first. If this prompt and the document conflict, this prompt wins; list any conflicts you find in your plan.

## Tech stack (use exactly this)

- **Next.js** (latest stable, App Router, React Server Components, Server Actions), **TypeScript** strict mode
- **Tailwind CSS** + **shadcn/ui** (Radix primitives), **lucide-react** icons
- **Supabase**: PostgreSQL, Auth (admin login only), Storage (product/offer images); use `@supabase/ssr`
- **next-intl** for Gujarati (`gu`, default) and English (`en`), locale in URL (`/gu/...`, `/en/...`)
- **zod** + **react-hook-form** for all forms; the same zod schemas validate on the server
- **Resend** for email (enquiry alert, password reset uses Supabase Auth email)
- **Cloudflare Turnstile** for spam protection on public forms
- **browser-image-compression** on upload (resize to max 1200px, WebP, under 200 KB) + `next/image`
- Deploy target: **Vercel** + **Supabase cloud**
- Package manager: **pnpm**. Testing: **Vitest** (unit) + **Playwright** (critical flows)

Check the current versions and APIs of these libraries before using them (especially Next.js, next-intl, @supabase/ssr, shadcn/ui); do not rely on outdated patterns.

## UI/UX direction

**Feel:** warm, trustworthy neighbourhood shop – clean, not flashy. Think "well-organised local store", not "big e-commerce app".

**Design tokens (define as CSS variables + Tailwind theme):**

- Primary: deep green `#1F6F43` (trust, freshness). Accent: turmeric/saffron `#E8A317` (offers, highlights). Background: warm off-white `#FAF7F2`. Surface: white. Text: `#1E1E1E` / muted `#5F5F5F`. Danger: `#C0392B`.
- WhatsApp green `#25D366` is used **only** for WhatsApp actions, so customers learn that green button = WhatsApp.
- Fonts: **Noto Sans Gujarati** (Gujarati) + **Inter** (Latin), via `next/font`. Gujarati body line-height ≥ 1.6; never letter-space Gujarati text.
- Base font size 16px (never smaller than 14px), tap targets ≥ 44×44px, rounded-xl cards, soft shadows, 8px spacing grid.
- WCAG 2.1 AA contrast. Visible focus states. Works with system font scaling up to 130%.

**Mobile layout (primary):**

- Sticky top bar: shop logo/name, language switch (ગુ / EN), search icon.
- **Bottom navigation** (5 items): Home, Categories, Search, My List (with item-count badge), WhatsApp.
- Floating WhatsApp button only on desktop (on mobile it lives in the bottom nav, to avoid covering content).

**Key screens:**

1. **Home:** offer banner carousel (auto-hide after end date) → search bar → category grid (icon + Gujarati name, 3 per row on mobile) → featured products (horizontal scroll) → shop info strip (timings, "Open now / Closed" computed from working hours, call + WhatsApp buttons) → Google Map preview.
2. **Products / Category page:** sticky category chips (horizontal scroll), filter "In stock only", sort (name, price). 2-column product grid on mobile, 4 on desktop.
3. **Product card:** image (1:1), name (current locale; fall back to English), brand, variant selector (segmented chips e.g. `500 g | 1 kg | 5 kg`), price for selected variant, stock badge, quantity stepper (− 1 +) + "Add to list" button, small "Enquire" link. Out-of-stock variants are shown but disabled.
4. **Product details:** image gallery (swipe), all variants with prices, "Price as on {date}" + notice "Prices may change. Please confirm the final price at the shop.", Add to list, Enquire, Share on WhatsApp.
5. **My List:** items grouped with qty steppers, remove, clear list; estimated total labelled "Approximate total (confirm at shop)"; name + mobile + consent checkbox + Turnstile; primary CTA **"Send list on WhatsApp"**. Empty state with illustration-free friendly text + "Browse categories" button.
6. **Enquiry sheet:** bottom sheet (mobile) / dialog (desktop) with name, mobile, optional message, consent, Turnstile; success state offers "Also chat on WhatsApp".
7. **Offers, About Us, Contact, Privacy Policy** pages per the requirement doc. Footer on all pages: address, phone, hours, FSSAI no., GSTIN, Privacy Policy link.

**States everywhere:** skeleton loaders, empty states, inline validation errors in the current language, toast confirmations, offline-friendly error message ("No internet. Please try again.").

**Admin panel UX (owner uses it at the counter on a phone):**

- Mobile-first layout; bottom tab bar on mobile (Dashboard, Quick Update, Enquiries, More), sidebar on desktop.
- **Quick Update** is the star screen: search box auto-focused → list of matching products with each variant's price as an inline editable number field and an In stock / Out of stock toggle; saves on blur/toggle with optimistic UI and a toast. No form opening needed.
- **Payment reminder popup:** modal shown once per login session when reminders are overdue or due within 3 days; overdue in red, due-soon in amber; actions "Mark paid" and "Remind me later".
- Confirmation dialog before any delete. Large, clear buttons. English UI for admin (keep strings in next-intl so Gujarati can be added later).

## Data model (Supabase / PostgreSQL)

Create SQL migrations in `supabase/migrations`. Use `uuid` PKs, `created_at`/`updated_at` timestamps with an update trigger.

- `shop_settings` (single row): shop_name_en/gu, logo_path, address_en/gu, phone, whatsapp_number (E.164 without +, e.g. `91XXXXXXXXXX`), email, working_hours (jsonb per weekday with open/close), map_embed_url, map_lat, map_lng, fssai_number, gstin, about_en/gu, notification_email
- `categories`: slug (unique), name_en, name_gu, icon (lucide name), sort_order, is_active
- `products`: slug (unique), category_id, brand, name_en, name_gu, description_en, description_gu, is_featured, is_active
- `product_variants`: product_id, label (e.g. "1 kg"), quantity numeric, unit enum (`g, kg, ml, l, piece, pack, bag, tin`), price numeric(10,2), in_stock bool, price_updated_at (set by trigger whenever price changes), sort_order
- `product_images`: product_id, storage_path, sort_order
- `enquiries`: type enum (`single, list`), customer_name, mobile, message, consent bool, consent_at, locale, status enum (`new, contacted, closed`), owner_note
- `enquiry_items`: enquiry_id, product_id (nullable, on delete set null), variant_id (nullable), product_name_snapshot, variant_label_snapshot, qty, price_snapshot
- `offers`: title_en, title_gu, image_path, link_type enum (`none, product, category`), link_id, start_date, end_date, is_active
- `payment_reminders`: title, amount numeric(12,2), due_date, note, status enum (`pending, paid`), paid_at
- `admin_profiles`: user_id (auth.users), display_name, role enum (`owner, staff`)

**Security (non-negotiable):**

- Enable **RLS on every table**. Public (anon) can only `select` active categories/products/variants/images/current offers and shop_settings. Anon has **no insert** rights anywhere.
- Enquiries are created only through a **Server Action** that: validates with zod → verifies Turnstile → rate-limits by IP + mobile (e.g. 5 per hour) → inserts with the service-role client on the server → sends the Resend email → returns the `wa.me` URL. The service-role key must never reach the client bundle.
- Admin routes protected in middleware + server-side session check; only users in `admin_profiles` can access. `staff` cannot delete products or see payment reminders.
- Storage buckets: `products` and `offers` public-read, write only for admins.
- Data retention: add a `pg_cron` job (or documented SQL) deleting enquiries older than 12 months, plus an admin "Delete customer data" action by mobile number.

Provide `supabase/seed.sql` built from the **client's real product list in `docs/product_catalog.csv`** (20 products in 7 categories: Dal & Pulses, Rice, Flour & Rava, Poha & Mamra, Edible Oil, Jaggery & Pooja, Cattle Feed). Use the English and Gujarati names and suggested variants from the CSV exactly as written. Prices are not yet available: seed realistic placeholder prices and flag them clearly in `docs/PROGRESS.md` as "to be replaced with client prices". Also seed 2 offers, 3 payment reminders, and shop settings with placeholder values. Write a small script `scripts/import-products.ts` that can re-import the CSV (upsert by product slug) so the client's final prices and sizes can be loaded later without editing SQL.

Notes on this catalog:

- The **Cattle Feed** category (maize crush, maize cake, cottonseed cake) is sold in **bags**, and edible oil also in **tins** (15 kg / 15 L), so the unit enum must support these.
- Coconut (Shreefal) is sold per **piece**.
- Most items are loose (unbranded) goods sold by weight; brand is optional and shown only when present.
- Use a neutral placeholder image per category until the client sends real product photos.

## WhatsApp message format

Build `lib/whatsapp.ts` with pure, unit-tested functions:

- `buildProductEnquiryMessage(product, variant, locale)` → e.g. `Hi, I am interested in Toor Dal (1 kg).`
- `buildListMessage(items, customer, locale)` → numbered list: `1) Toor Dal 1 kg x 2`, then name and mobile; Gujarati version when locale is `gu`.
- `buildWaLink(number, message)` → `https://wa.me/<number>?text=<encodeURIComponent(message)>`
- Keep messages under ~1500 characters; if a list is longer, truncate with "+N more items (see enquiry #ID)".

## My List

- Client-side store (Zustand with `persist` to localStorage, wrapped in try/catch) keyed by variant_id, with qty.
- On page load, re-validate list items against the database (removed products, changed prices, out-of-stock) and show a small notice if anything changed.

## Non-functional requirements

- **Performance:** Lighthouse mobile ≥ 90 for Performance, Accessibility, Best Practices, SEO on Home and Product pages. Use ISR/`revalidateTag` so catalog pages are static but update within seconds when the admin saves (call `revalidateTag` in admin server actions).
- **SEO:** per-page metadata in both languages, `hreflang` alternates, `sitemap.xml`, `robots.txt`, Open Graph images, JSON-LD `GroceryStore` (LocalBusiness) on Home/Contact and `Product` on product pages (no `Offer` with checkout semantics).
- **Accessibility:** semantic HTML, labels on every input, keyboard navigable, `lang` attribute per locale.
- **Code quality:** ESLint + Prettier, no `any`, server/client components separated clearly, data access in `lib/data/*`, reusable UI in `components/ui`, feature components in `components/<feature>`.
- **Env:** `.env.example` with every variable documented. Never commit secrets.

## Suggested structure

```
app/[locale]/(public)/...   page routes: home, categories/[slug], products/[slug], list, offers, about, contact, privacy
app/[locale]/admin/...      login, dashboard, quick-update, products, categories, enquiries, offers, reminders, settings
app/actions/                server actions (enquiry, admin CRUD)
components/ui, components/catalog, components/list, components/admin
lib/supabase (server, browser, admin clients), lib/data, lib/whatsapp.ts, lib/validation
messages/gu.json, messages/en.json
supabase/migrations, supabase/seed.sql
docs/
tests/unit, tests/e2e
```

## Way of working – milestones

Work in these milestones **in order**. At the end of each milestone: run lint, type-check and tests, give me a short summary (what was built, how to check it, any decisions or open issues), then **stop and wait for my "continue"**. Keep a `docs/PROGRESS.md` updated, and create a `CLAUDE.md` with project conventions in Milestone 0.

0. **Plan & scaffold** – read `/docs`, confirm the plan, list assumptions/conflicts, scaffold Next.js + Tailwind + shadcn/ui + next-intl, design tokens, fonts, layout shell (top bar, bottom nav, footer), CLAUDE.md, `.env.example`.
1. **Database** – migrations, enums, triggers, RLS policies, storage buckets, seed data, generated TypeScript types. Include SQL tests or a script proving anon cannot insert or read inactive rows.
2. **Public catalog** – Home, categories, product listing with filters/sort, product details, search (English name, Gujarati name, brand; use Postgres `ilike` or `pg_trgm`), offers page, About, Contact, Privacy, open-now logic.
3. **My List + enquiries + WhatsApp** – list store, enquiry sheet, list page, server action with Turnstile + rate limit + Resend, WhatsApp helpers with unit tests.
4. **Admin core** – auth, middleware, roles, dashboard, products & variants CRUD with image upload/compression/reorder, categories, **Quick Update** screen, cache revalidation.
5. **Admin operations** – enquiries list/detail/status/notes/WhatsApp reply link, offers CRUD with date scheduling, payment reminders CRUD + login popup, shop settings, data deletion by mobile.
6. **Quality pass** – SEO, JSON-LD, sitemap, Lighthouse fixes, accessibility audit, Gujarati copy review list (strings I must verify with the client), empty/error/loading states.
7. **Tests & deployment** – Playwright tests for: browse → add to list → send on WhatsApp (assert wa.me URL); single enquiry; admin login → quick price update → price visible on public page; reminder popup appears for due reminder. Write `docs/DEPLOYMENT.md` (Supabase project setup, env vars, Vercel deploy, custom domain + SSL, Resend domain verification, Turnstile keys, Google Business Profile checklist) and `docs/OWNER_GUIDE.md` (simple steps for the shop owner, with screenshots placeholders).

## Acceptance criteria (Phase 1)

1. A product added or edited in admin appears correctly on the website in both languages within a few seconds.
2. A customer can find a product by category and by search on a mobile phone.
3. A customer can submit an enquiry; the owner receives an email and sees it in admin.
4. A customer can add several items to My List and send them on WhatsApp as one pre-filled message.
5. The owner can change a price or stock status from Quick Update on a phone.
6. The payment reminder popup appears on login when a reminder is due or overdue.
7. An offer banner appears on its start date and disappears after its end date.
8. The site runs over HTTPS; FSSAI number, GSTIN and Privacy Policy are visible.

Start now with **Milestone 0**: read `/docs`, then present your plan, assumptions and any questions before writing code.
