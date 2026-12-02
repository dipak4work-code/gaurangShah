@AGENTS.md

# Kirana Store – project conventions

Catalog + WhatsApp enquiry website for a kirana store in Gujarat (Phase 1).
**Source of truth:** `docs/kirana_claude_code_prompt.md` (wins over the .docx requirement doc).
**Status:** `docs/PROGRESS.md`. Work milestone by milestone; after each one run `pnpm check`,
summarise, and stop for the user's "continue".

## Hard scope rules

No online payment, cart checkout, orders, invoices, delivery/address capture, customer login
or POS integration. Don't add features beyond the prompt without asking.

## Stack (versions checked 2026-11-30)

Next.js 16 (App Router, Turbopack, **Cache Components on**), React 19, TypeScript strict,
Tailwind v4 (CSS-first config in `app/globals.css`, no tailwind.config), shadcn/ui (radix-nova,
`cn` comes from the `cn` package), next-intl 4, Supabase (`@supabase/ssr`), zod 4,
react-hook-form, zustand 5, Vitest, Playwright. Package manager: **pnpm**.

Next 16 differences that matter here:

- `middleware.ts` is now **`proxy.ts`** (exports `proxy`/default).
- Cache Components: data is dynamic by default; cache with `"use cache"` + `cacheTag()`, and
  invalidate from admin Server Actions with `revalidateTag()`. No `export const runtime`.
  Don't call `new Date()`/`Math.random()` in prerendered server components (use a cached fn or
  move to the client).
- Read the bundled docs in `node_modules/next/dist/docs/` before using an unfamiliar API.

## i18n

- Locales `gu` (default) and `en`, always prefixed: `/gu/...`, `/en/...`.
- `app/[locale]/layout.tsx` is the **root layout**; locale comes from `next/root-params`
  (`import { locale } from "next/root-params"`), not `setRequestLocale`.
- `next/root-params` does NOT work in Server Actions / Route Handlers → pass `locale`
  explicitly there (`getTranslations({ locale, namespace })`).
- The proxy strips `Accept-Language` so first visits are Gujarati; the choice is remembered in
  the `NEXT_LOCALE` cookie.
- All UI strings live in `messages/{gu,en}.json` (English is the type source via
  `global.d.ts`). Admin UI is English but still uses message keys.
- Use `Link`, `useRouter`, `usePathname`, `redirect` from `@/i18n/navigation`, never from
  `next/link` / `next/navigation` (except `notFound`).
- Product/category names: show the current locale, fall back to English when Gujarati is empty.

## Structure

```
app/[locale]/(public)/   public pages (shell: TopBar, BottomNav, SiteFooter, WhatsAppFab)
app/[locale]/admin/      admin (Milestone 4+)
app/actions/             Server Actions
components/ui            shadcn primitives (edited for 44px targets) – generic only
components/layout|catalog|list|admin   feature components
lib/data/*               ALL data access (server-only); lib/supabase/* clients
lib/validation/*         zod schemas shared by client forms and Server Actions
lib/whatsapp.ts          pure wa.me helpers (unit-tested)
supabase/migrations, supabase/seed.sql, scripts/
tests/unit (Vitest), tests/e2e (Playwright, runs against `pnpm build` output)
```

## Code rules

- No `any`. Server Components by default; add `"use client"` only for interactivity.
- Service-role key only in server code (`lib/supabase/admin.ts` with `import "server-only"`).
- RLS on every table; anon never inserts. Enquiries go through a Server Action
  (zod → Turnstile → rate limit → insert → email → return wa.me URL).
- Every form: zod + react-hook-form, same schema re-validated on the server, errors shown
  in the current language.

## Design system

- Tokens in `app/globals.css`: `bg-primary`/`text-brand` (#1F6F43 green), `bg-saffron`
  (#E8A317, dark text only), `bg-whatsapp` + `text-whatsapp-ink` (#25D366, WhatsApp actions
  ONLY – white text on it fails contrast), background #FAF7F2, cards white, `shadow-card`.
- Fonts: Inter + Noto Sans Gujarati via `next/font`. Gujarati line-height ≥ 1.6, never
  letter-spaced (enforced globally for `:lang(gu)`).
- Min text 14px (`text-sm`), body 16px; tap targets ≥ 44×44 (`h-11`/`size-11`; Button sizes
  already comply); rounded-xl cards; 8px spacing grid; visible focus rings; rem units only.
- Mobile: sticky top bar + 5-item bottom nav; floating WhatsApp button on `md+` only.

## Commands

`pnpm dev` · `pnpm check` (lint + typecheck + unit) · `pnpm build` · `pnpm test:e2e`
(needs `pnpm build` first) · `pnpm format`.
No Docker on the dev machine: use the Supabase cloud dev project (`.env.local`), not
`supabase start`.

## Database workflow

- New schema change → new file in `supabase/migrations/` → `pnpm db:push` → `pnpm db:types`
  → `pnpm test:db`. Never edit an applied migration.
- `pnpm db:seed:generate` rebuilds `supabase/seed.sql` from the CSV (don't hand-edit it).
- Catalog reads use `createPublicClient()` (RLS = what the public sees). The service-role
  client is only for enquiry inserts and rate limiting.
- `shop_settings` for anon: select explicit columns (no `notification_email`, no `*`).

## Admin conventions

- Admin pages live in `app/[locale]/admin/(panel)` (auth-gated shell) and `(auth)` (login etc.).
  Call `requireAdmin(locale)` / `requireOwner(locale)` in pages, `assertAdmin()` in actions.
- Session reads go through `createSessionClient()`, which calls `connection()` first (session
  checks read the clock; Cache Components forbids that during prerender).
- After any catalog/offer write, call `refreshPublicSite(tags, paths)` in
  `app/actions/admin-catalog.ts` style: `updateTag()` + background warm-up of affected pages.
- Admin UI strings: `Admin.*` in messages (English copy in both locale files for now).
- Components that read the URL (`usePathname`, `useSearchParams`) must sit inside `<Suspense>`.
- e2e: tests that mutate shared data go in `admin.spec.ts` (runs after public tests); create
  and delete their own users/rows.

## SEO & performance conventions

- Page metadata: `return seo({ path, title, description, image?, noindex? })` from `lib/seo.ts`.
- New client component using a new message namespace → add it to
  `i18n/client-messages.ts`, or its strings won't reach the browser.
- Catalog links in dense grids use `prefetch={false}`.
- Don't put Gujarati text in `next/og` images (no Indic shaping).
- Lighthouse locally is unreliable (low benchmark index); confirm with PageSpeed Insights.
