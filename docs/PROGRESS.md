# Progress – Kirana Store Phase 1

| #   | Milestone                                        | Status               |
| --- | ------------------------------------------------ | -------------------- |
| 0   | Plan & scaffold                                  | ✅ Done (2026-11-30) |
| 1   | Database (migrations, RLS, storage, seed, types) | ✅ Done (2026-11-30) |
| 2   | Public catalog                                   | ✅ Done (2026-11-30) |
| 3   | My List + enquiries + WhatsApp                   | ✅ Done (2026-12-01) |
| 4   | Admin core                                       | ✅ Done (2026-12-01) |
| 5   | Admin operations                                 | ✅ Done (2026-12-01) |
| 6   | Quality pass                                     | ✅ Done (2026-12-01) |
| 7   | Tests & deployment                               | ⏳ Next              |

## Milestone 0 – Plan & scaffold

Built:

- Next.js 16.4.6 + React 19 + TS strict, Tailwind v4, shadcn/ui (radix-nova), pnpm.
- next-intl 4.16: `/gu` (default) and `/en`, locale from `next/root-params`, `proxy.ts`
  ignores `Accept-Language`, `NEXT_LOCALE` cookie remembers the choice for 1 year.
- Design tokens, Inter + Noto Sans Gujarati, 44px buttons/inputs.
- Shell: sticky top bar (name, ગુ/EN switch, search), mobile bottom nav (Home, Categories,
  Search, My List, WhatsApp), desktop header links + floating WhatsApp button, footer with
  address, phone, hours, FSSAI, GSTIN, Privacy link; skip link; localized 404.
- Tooling: ESLint (flat, no-`any`), Prettier (+ tailwind plugin), Vitest (6 tests),
  Playwright (mobile Pixel 7 + desktop; 10 shell tests). `CLAUDE.md`, `.env.example`.

Verified: `pnpm lint` ✅ · `pnpm typecheck` ✅ · `pnpm test` 6/6 ✅ · `pnpm build` ✅
(`/gu`, `/en` fully static) · `pnpm test:e2e` 10 passed, 2 skipped by design ✅.

Known gaps (by plan):

- Nav targets (categories, search, list, offers, about, contact, privacy) show the 404 page
  until Milestones 2–3. My List badge is fixed at 0 until Milestone 3.
- Shop settings are hard-coded placeholders in `lib/data/shop-settings.ts` until Milestone 2
  reads `shop_settings` from Supabase.
- WhatsApp icon is lucide `MessageCircle` on WhatsApp green (lucide has no brand icons).

## Milestone 1 – Database

Built (applied to the Supabase dev project `lckvpkvfubmpdyvtpskp`, Mumbai):

- `supabase/migrations/`: `base` (pg_trgm, enums incl. `bag`/`tin`, `private` schema,
  `set_updated_at`), `tables` (all spec tables + `enquiries.ref` short number +
  `rate_limit_events`; checks for mobile format, consent, dates, prices; trigram search
  indexes), `rls`, `storage`, `retention`.
- RLS on every table. anon: read active categories, products in active categories, their
  variants/images, current offers (Asia/Kolkata dates), shop settings **except
  `notification_email`** (column grant). anon has no INSERT/UPDATE/DELETE privilege at all.
  Admins (`admin_profiles`) manage catalog/offers/enquiries; **owner-only**: delete
  products/categories/enquiries, payment reminders, shop settings updates.
- Storage: public-read `products` and `offers` buckets (1 MB, webp/jpeg/png); admin-only writes.
- `price_updated_at` trigger (moves only on real price change); `updated_at` triggers.
- pg_cron job `purge-expired-data` daily 02:30 IST: enquiries > 12 months, rate-limit events
  > 2 days. Manual fallback: `select private.purge_expired_data();`
- `supabase/seed.sql` generated from the CSV by `scripts/generate-seed.ts`: 7 categories,
  20 products, 45 variants (names/variants exactly as in the CSV), placeholder shop settings,
  2 offers (one live, one in 10 days), 3 reminders (overdue, due in 2 days, in 60 days).
- `scripts/import-products.ts` (`pnpm import:products [file] [--dry-run] [--prune]`):
  upsert by slug; prices only change when the CSV `price_inr` column has them
  (`"90 | 170"` aligned with `suggested_variants`).
- Typed clients in `lib/supabase/`: `public` (cookie-less anon, safe in `"use cache"`),
  `server` (admin session), `browser`, `admin` (service role, server-only);
  `database.types.ts` generated (`pnpm db:types`).

Verified: lint ✅ · typecheck ✅ · unit 21/21 ✅ · **`pnpm test:db` 26/26 ✅** (anon writes
rejected with 42501 on all 11 tables + update/delete + storage uploads; inactive
products/categories/variants/images, expired/future/inactive offers, enquiries, reminders,
admin profiles, notification email all hidden; price trigger; consent/mobile checks) ·
build ✅ · e2e 10/10 ✅.

Notes for later milestones:

- anon can't `select('*')` on `shop_settings` (column grant) – list columns explicitly.
- `next/root-params` is unavailable in Server Actions – pass `locale` explicitly.

### Placeholder prices (to be replaced with client prices)

All 45 variant prices in `scripts/lib/seed-defaults.ts` are **placeholders**. To load real
prices: fill the CSV `price_inr` column (e.g. `"85 | 165 | 800"`), then
`pnpm import:products --dry-run` and `pnpm import:products`.

## Milestone 2 – Public catalog

Built:

- Data layer (`lib/data/*`): cached reads (`"use cache"` + `cacheTag`) through the anon
  client – catalog (`hours` life, tag `catalog`), offers (`minutes`, tag `offers`), shop
  settings (`days`, tag `shop-settings`). Admin saves will call `revalidateTag(tag, "max")`.
- Pages: Home (offers carousel, search, category grid, popular items, open-now + hours +
  Call/WhatsApp/Directions, map), Categories, Category listing and All products (sticky
  chips, "In stock only", sort by name/price, 2/3/4-column grid), Product details (gallery,
  all sizes with prices and stock, "Price as on", price notice, Share on WhatsApp), Search
  (Postgres ILIKE on English name, Gujarati name, brand), Offers, About, Contact, Privacy.
- Product card: per-category placeholder image, size chips (radio group, out-of-stock sizes
  disabled), price of the chosen size, stock badge.
- "Open now" computed in the browser in IST (supports past-midnight hours), so the static
  page never shows a stale status. Error page with offline message; skeleton loaders.
- 90 pages prerendered; new products/categories added later render on first visit.

Verified: lint ✅ · typecheck ✅ · unit 36/36 ✅ · build ✅ · e2e 44 passed, 2 skipped ✅
(home, listing filters/sort/size switch, details, search in both scripts, info pages,
404s, no horizontal scroll on mobile).

Notes:

- Unknown product/category URLs: the first visit returns HTTP 200 with `noindex` and the
  not-found page (Partial Prerendering streams the shell first); repeat visits return 404.
  Search engines won't index them either way.
- Offers appear/disappear within ~1 minute of the date change (cache life `minutes`).
- Map embed only shows once a Google Maps embed URL is set in shop settings.
- "Add to list", quantity stepper and "Enquire" arrive in Milestone 3 (card + details).

## Milestone 3 – My List, enquiries, WhatsApp

Built:

- My List: zustand + persist (safe localStorage wrapper, cross-tab sync, hydrated after
  mount), keyed by size; badge in bottom nav and desktop header. `/list` re-checks the saved
  list against the live catalog once per visit (removes hidden products, updates prices,
  flags out-of-stock), groups by category, qty steppers, remove, clear (with confirm),
  "Approximate total (confirm at shop)", name + mobile + consent + Turnstile →
  "Send list on WhatsApp" (opens wa.me), success state with "Open WhatsApp" again.
- Cards and product page: size → quantity stepper → "Add to list" (toast with "View list")
  and "Enquire". One site-wide enquiry form: bottom sheet on mobile, dialog on desktop;
  success shows enquiry # and "Also chat on WhatsApp". Contact page has a general form.
- Server Actions (`app/actions/enquiry.ts`): zod (same schemas as the forms) → Turnstile →
  rate limit 5/hour per hashed IP and per hashed mobile → atomic insert via
  `create_enquiry()` RPC (service role only; new migration) → owner email via Resend
  after the response (best effort) → wa.me URL. Prices/names are taken from the DB, never
  from the browser.
- `lib/whatsapp.ts`: spec message formats in English/Gujarati, 1500-char cap with
  "+N more items (see enquiry #ID)".

Verified: lint ✅ · typecheck ✅ · unit 55/55 ✅ · `test:db` 32/32 ✅ (atomic insert +
rollback, anon can't call the RPC, rate limiter) · build ✅ · e2e 58 passed, 2 skipped,
twice in a row ✅ (browse → add → send asserts the wa.me text; single enquiry saved with
snapshot; contact form; Gujarati validation and message; list re-check; empty state).

Notes:

- **Email alerts need `RESEND_API_KEY`** (+ a verified sender domain for
  `ENQUIRY_FROM_EMAIL`, Milestone 7). Until then they are skipped and logged; enquiries
  are still saved for admin.
- Local/dev uses Cloudflare's Turnstile **test keys** (widget shows "For testing only").
- e2e runs raise `ENQUIRY_RATE_LIMIT` for the test server only and delete their own rows.

## Milestone 4 – Admin core

Built:

- Auth: `/[locale]/admin/login`, forgot/reset password (Supabase Auth; email link lands on
  `/api/auth/callback`), sign out. `proxy.ts` refreshes the session and sends signed-out
  visitors to login; every admin page re-checks `admin_profiles` on the server
  (`lib/auth/admin.ts`); every admin Server Action re-checks too, and RLS enforces it a
  third time. Signed-in users without an admin profile are refused.
- Roles: staff can't delete products/categories (button hidden + RLS) and can't open
  reminders/settings (owner-only pages redirect).
- Shell: sidebar (desktop), bottom tabs Dashboard / Quick Update / Enquiries / More (mobile).
- Dashboard: product counts, out-of-stock sizes, new enquiries / lists, reminders due &
  overdue (owner only).
- **Quick Update**: auto-focused search, inline price fields (save on blur/Enter), stock
  switches (save on tap), optimistic UI + toast, reverts on failure.
- Products: list with search/category/status filters; editor (names, slug auto from
  English name, category, brand, descriptions, active, featured, sizes with reorder/remove,
  "price as on" per size). Saved atomically by `admin_save_product()` (new migration,
  security invoker → RLS applies). Photos: compressed in the browser (≤1200 px, WebP,
  < 200 KB), uploaded to Storage with the admin session, reorder, delete. Owner-only delete
  with confirmation (removes photos from Storage too).
- Categories: add, rename, icon picker, show/hide, reorder, owner-only delete (refused while
  it has products).
- Public refresh after every save: `updateTag()` + background re-request of the affected
  pages (product, its category, home, all products, both languages), so the change is live
  within seconds (Next serves a prerendered page stale once while regenerating).
- `pnpm admin:create --email … --name "…" --role owner|staff` creates logins.
- Enquiries / Offers / Reminders / Settings pages are placeholders until Milestone 5.

Verified: lint ✅ · typecheck ✅ · unit 55/55 ✅ · `test:db` 42/42 ✅ (staff vs owner vs
signed-in non-admin, incl. storage uploads and the save RPC) · build ✅ · e2e 68 passed,
2 skipped, twice ✅ (login gate + wrong password, quick price/stock → public page within
seconds, create product → visible in Gujarati → delete, staff restrictions, sign out).
Admin e2e tests run after the public ones (they change shared catalog data).

To do before go-live:

- Supabase → Authentication → URL Configuration → **Redirect URLs**: add
  `http://localhost:3000/**` (and the production URL later) so password-reset links work.
- Supabase's built-in email sender only delivers to project team members and is heavily
  rate-limited → set up custom SMTP (Resend) in Milestone 7 for password resets.

## Milestone 5 – Admin operations

Built:

- **Enquiries**: list with filters (status, type, date range, name or mobile), new ones
  highlighted; detail with customer, consent time, language, items with snapshot prices
  and approximate total, **Reply on WhatsApp** (pre-filled greeting in the customer's
  language), Call, status New / Contacted / Closed, owner note, delete (owner).
- **Offers**: add/edit/delete, banner upload (compressed WebP), link to a product or
  category, start/end dates with Live / Scheduled / Ended / Off status, on/off switch.
- **Payment reminders** (owner): add/edit/delete, mark paid/unpaid, pending/paid filter,
  total pending, overdue in red / due-soon in amber. **Login popup**: once per login
  session, lists reminders overdue or due within 3 days, "Mark paid" and "Remind me later".
- **Shop settings** (owner): names, logo, address, phone, WhatsApp number, public email,
  enquiry-alert email, working hours per day (with "copy Monday to all"), Google Maps
  embed + coordinates, FSSAI, GSTIN, About text. Validated (WhatsApp digits, emails,
  Google-only map links, times).
- **Delete customer data** (owner, DPDP): find by mobile → count → delete all enquiries.
- Public refresh after saves now warms only the affected pages, one at a time, on the
  server that handled the request.
- Phone layout: admin list rows (offers, reminders, categories) use two rows on small screens.

Verified: lint ✅ · typecheck ✅ · unit 69/69 ✅ · `test:db` 42/42 ✅ · build ✅ · e2e
79 passed, 3 skipped (by design), on three consecutive runs ✅ — new: reminder popup once per
login (overdue + due-soon shown, later hidden), staff never sees reminders, enquiry
filter → WhatsApp reply link → status + note, offer live on site then removed, WhatsApp
number change reaches the public site, customer data deletion.

Notes:

- If two admins edit offers at the very same moment, the public Offers page can lag up to
  one minute (its cache lifetime) before showing the latest change.
- The seed reminder "Oil distributor" is marked paid (changed in the admin panel during
  manual testing) – left as is.

## Milestone 6 – Quality pass

Built:

- SEO: per-page titles/descriptions in both languages (`lib/seo.ts`), canonical +
  hreflang (gu, en, x-default → gu), Open Graph/Twitter tags, `metadataBase`;
  `sitemap.xml` (all public pages × 2 languages with alternates), `robots.txt` (blocks
  admin, API, search, My List); search and My List are `noindex`.
- Structured data: `GroceryStore` (address, hours, phone, GSTIN, geo when set) on Home and
  Contact; `Product` on product pages – no `Offer` (no checkout).
- Share image `/[locale]/opengraph-image` (English text: the image renderer cannot shape
  Gujarati script); products with photos use their photo.
- Accessibility: axe-core (WCAG 2.1 A/AA) e2e on 14 pages + filled list + open enquiry form,
  both viewports – all clean. Fixed: language switch accessible name now contains its
  visible text (WCAG 2.5.3).
- Performance work: only client-needed translation namespaces are sent to the browser
  (−20 KB HTML/page); ICU messages precompiled at build (no message parser in the
  browser); enquiry form loads on first use; Inter self-hosted as basic-Latin only (the
  Google latin-ext file was downloaded on every page just for "₹": −84 KB); no viewport
  prefetch on product cards/category tiles/chips/offer banners (saves customers' data);
  no `backdrop-blur` (expensive on low-end phones). Page weight 627 KB → ~500 KB.
- `docs/GUJARATI_REVIEW.md` (`pnpm gu:review`): 193 customer-facing strings, English next
  to Gujarati, ⭐ on copy written during development – for the client to check.
- Admin error screen.

Verified: lint ✅ · typecheck ✅ · unit 69/69 ✅ · `test:db` 42/42 ✅ · build ✅ · e2e
117 passed, 3 skipped (by design), twice ✅ (incl. 30 accessibility + 4 SEO tests).

**Lighthouse (mobile, local `next start`) – target not yet confirmed:**

| Page                    | Performance | Accessibility | Best practices | SEO |
| ----------------------- | ----------- | ------------- | -------------- | --- |
| `/gu`                   | 52–68       | 100           | 100            | 92* |
| `/gu/products/toor-dal` | 57–69       | 100           | 100            | 92* |

\*SEO 92 only because the canonical URL (`NEXT_PUBLIC_SITE_URL`) differs from the local test
port; 100 when they match. Performance numbers on this machine are not reliable: its
Lighthouse benchmark index swings between ~480 and ~1,800 between runs (a normal
desktop is ~1,500+), and simulated blocking time (3–7 s) is far above a real 4× CPU
trace (~1.5 s of main-thread work). **Verify with PageSpeed Insights on the Vercel
deployment (Milestone 7).** If still below 90 there, next levers: subset the Gujarati font
to the glyphs used, fewer client components per product card, lighter Toaster.

## Decisions

- Conflicts with the .docx resolved in favour of the prompt: WhatsApp FAB desktop-only;
  enquiries only via Server Action (anon has no insert); "within seconds" via cache tags;
  units include `bag`, `tin`; categories from the CSV.
- Text on WhatsApp green and saffron is dark (`#0B3D20` / `#1E1E1E`); white fails WCAG AA.
- First visit is always Gujarati, even when the phone's language is English.
- Owner-only actions beyond the spec's "staff can't delete products / see reminders":
  deleting categories and enquiries, and editing shop settings (WhatsApp number etc.).
- Variant parsing: "15 kg tin" / "15 L tin" → 1 `tin` (size in label); "Bag (size to
  confirm)" → 1 `bag`; brand "Loose" → no brand.
- Backups: Supabase Free has no automatic backups → monthly export procedure goes into
  DEPLOYMENT.md (Milestone 7) unless the client takes the Pro plan.

## To confirm with the client

Received 2026-12-01 and saved in shop settings: GSTIN `24AVQPS8652P1ZF` (check digit valid),
FSSAI `10720004000085`, WhatsApp `919408398747`, email (public + enquiry alerts), map pin at
Umreth (22.694437, 73.114259) with an embedded Google map; address "163, Market Yard,
Umreth – 388220, Gujarat" (Gujarati version added).

- [ ] **Shop name** (English + Gujarati) – still "Kirana Store" placeholder.
- [ ] **Phone for calls** – set to the WhatsApp number; confirm or give a separate number.
- [ ] Working hours – still the placeholder 8:00 AM – 9:00 PM every day.
- [ ] About Us text.
- [ ] **All prices** – seeded prices are placeholders, to be replaced with client prices.
- [ ] Bag sizes: Shriji Makai Bhardo = 50 kg (from bag print), Gopal = 40 kg (from poster),
      Pashupati Kapas Khol = unknown.
- [ ] "Gopal Makai Khol (Maize Cake)" in the CSV vs "Gopal Makai Pashuahar" on the bag.
- [ ] "Haran Makai Pashuahar" (Keshav Agro, 40 kg) appears in a poster but not in the CSV –
      add as a product?
- [ ] Per-row CSV notes: rice varieties, atta loose/brand, thick/thin poha, Tirupati oil type,
      oil brands, jaggery type.
- [ ] Gopal poster uses Motu Patlu cartoon characters (copyrighted) – not usable on the site;
      need a plain bag photo.
- [ ] Gujarati UI copy review (list compiled in Milestone 6), incl. the Privacy Policy text
      and the About "why shop with us" points (placeholder marketing copy).

## Security notes

- The Supabase secret key and DB password were shared in chat on 2026-11-30 → **rotate both
  before real data goes in** (Project Settings → API Keys; Database → Reset password).

## Extra: Payment reminders – Excel bulk add + download (2026-12-02)

Owner-only (staff get 403). On **Admin → Payment reminders**:

- **Add from Excel** – download the blank template (Reminders + Instructions sheets), fill one reminder per row
  (Title, Amount, Due date; optional Note, Status), upload. A preview shows rows that will be added, duplicates
  (same title + due date + amount, already saved or repeated in the file) and rows with problems (with the reason).
  Nothing is saved until **Add N reminders** is pressed; bad rows and duplicates are skipped.
- **Download Excel** – all reminders as `payment-reminders-YYYY-MM-DD.xlsx` (can be edited and re-imported).
- Limits: .xlsx only, max 2 MB, 500 rows. Dates accept dd/mm/yyyy, yyyy-mm-dd or real Excel dates; amounts accept ₹, Rs, commas.
- Code: `lib/admin/reminder-sheet.ts` (exceljs, pure), `app/api/admin/reminders/{export,template,import}/route.ts`
  (each checks owner itself – /api bypasses the proxy), `importReminders` in `app/actions/admin-ops.ts`
  (re-validates, skips duplicates), `components/admin/reminder-import.tsx`.
- Tests: 38 unit (`tests/unit/reminder-sheet.test.ts`) + 4 e2e in `tests/e2e/admin.spec.ts`.
- Dev-machine note: if e2e shows mass timeouts, a stale server is probably holding port 3100 – kill it and use `--workers=3`.
