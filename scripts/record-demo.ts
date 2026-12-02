/**
 * Record two captioned walkthrough videos of the website and the admin panel,
 * against a running production server.
 *
 *   pnpm build && pnpm start --port 3130      (in another terminal)
 *   pnpm demo:record                          (phone screen  → demo/*.webm)
 *   pnpm demo:record:laptop                   (1366×768 laptop → demo/*-laptop.webm)
 *
 * Uses a temporary admin login (deleted afterwards). WhatsApp links are
 * intercepted, so nothing is sent; the demo enquiry is deleted at the end.
 */
import { type Browser, chromium, devices, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

import type { Database } from "../lib/supabase/database.types";

const BASE = process.env.DEMO_BASE_URL ?? "http://localhost:3130";
const OUT = resolve(import.meta.dirname, "../demo");
const LAPTOP =
  process.env.DEMO_DEVICE === "laptop" || process.argv.includes("--laptop");
// 1366×768 is the most common laptop screen; phone = Pixel 7.
const DEVICE = LAPTOP
  ? { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } }
  : devices["Pixel 7"];
const SUFFIX = LAPTOP ? "-laptop" : "";

const db = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** On-screen caption bar (also survives client navigations via re-injection). */
async function caption(page: Page, text: string, hold = 1800) {
  await page.evaluate(
    ({ t, laptop }) => {
      let el = document.getElementById("demo-caption");
      if (!el) {
        el = document.createElement("div");
        el.id = "demo-caption";
        Object.assign(el.style, {
          position: "fixed",
          zIndex: "2147483647",
          // Phone: full width above the bottom nav. Laptop: centred pill near the bottom.
          ...(laptop
            ? {
                left: "50%",
                transform: "translateX(-50%)",
                bottom: "28px",
                maxWidth: "760px",
                width: "max-content",
              }
            : { left: "12px", right: "12px", bottom: "92px" }),
          background: "rgba(20,40,28,0.92)",
          color: "#fff",
          font: `600 ${laptop ? 20 : 17}px/1.4 Inter, 'Noto Sans Gujarati', sans-serif`,
          padding: "12px 16px",
          borderRadius: "14px",
          boxShadow: "0 6px 20px rgba(0,0,0,.25)",
          pointerEvents: "none",
          textAlign: "center",
        });
        document.body.appendChild(el);
      }
      el.textContent = t;
    },
    { t: text, laptop: LAPTOP },
  );
  await pause(hold);
}

async function scrollSlowly(page: Page, px: number, steps = 6) {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, px / steps);
    await pause(180);
  }
}

async function newRecordedPage(browser: Browser, baseName: string) {
  const name = `${baseName}${SUFFIX}`;
  const dir = join(OUT, `.tmp-${name}`);
  rmSync(dir, { recursive: true, force: true });
  const context = await browser.newContext({
    ...DEVICE,
    recordVideo: { dir, size: DEVICE.viewport },
  });
  // Never leave the site for WhatsApp during the demo.
  await context.route("https://wa.me/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<h2 style='font-family:sans-serif;padding:40px;color:#0b3d20'>WhatsApp opens here with the list ready to send ✔</h2>",
    }),
  );
  const page = await context.newPage();
  return {
    page,
    async finish() {
      await context.close();
      const file = readdirSync(dir).find((f) => f.endsWith(".webm"))!;
      renameSync(join(dir, file), join(OUT, `${name}.webm`));
      rmSync(dir, { recursive: true, force: true });
      console.log(`✔ demo/${name}.webm`);
    },
  };
}

// ---------------------------------------------------------------------------
// 1) Customer website
// ---------------------------------------------------------------------------
async function recordWebsite(browser: Browser, customerName: string) {
  const { page, finish } = await newRecordedPage(browser, "website-demo");

  await page.goto(`${BASE}/gu`);
  await caption(page, "Customer website – opens in Gujarati by default", 2500);
  await caption(page, "Today's offer, search and categories", 1500);
  await scrollSlowly(page, 700);
  await caption(page, "Popular items with sizes and prices", 2000);
  await scrollSlowly(page, 900);
  await caption(page, "Open now / closed, shop hours, Call and WhatsApp", 2200);

  await page.goto(`${BASE}/gu/categories/dal-pulses`);
  await caption(
    page,
    "Category page: filter “in stock only” and sort by price",
    1500,
  );
  await page.getByLabel("ક્રમ").selectOption("price-asc");
  await pause(1200);
  await page.getByLabel("માત્ર સ્ટોકમાં હોય તે").check();
  await pause(1200);

  const toor = page.getByRole("article").filter({ hasText: "તુવેર દાળ" });
  await toor.scrollIntoViewIfNeeded();
  await caption(page, "Pick a size – the price changes", 800);
  await toor.getByRole("radio", { name: "1 kg" }).click();
  await pause(900);
  await caption(page, "Choose quantity and add to My List", 800);
  await toor.getByRole("button", { name: "જથ્થો વધારો" }).click();
  await pause(500);
  await toor.getByRole("button", { name: "યાદીમાં ઉમેરો" }).click();
  await pause(1600);

  await page.goto(`${BASE}/gu/products/jaggery`);
  await caption(
    page,
    "Product page: all sizes, “price as on” date, price notice",
    2200,
  );
  await scrollSlowly(page, 600);
  await page.getByRole("button", { name: "યાદીમાં ઉમેરો" }).click();
  await caption(
    page,
    LAPTOP
      ? "Added – My List in the header shows the count"
      : "Added – the My List tab shows the count",
    1800,
  );

  await page.goto(`${BASE}/gu/list`);
  await caption(page, "My List: change quantities, approximate total", 2200);
  await scrollSlowly(page, 500);
  await caption(page, "Name, mobile and consent – then send on WhatsApp", 800);
  await page
    .getByLabel("તમારું નામ")
    .pressSequentially(customerName, { delay: 60 });
  await page
    .getByLabel("મોબાઇલ નંબર")
    .pressSequentially("98240 12345", { delay: 60 });
  await page.getByRole("checkbox").check();
  await page
    .locator('input[name="cf-turnstile-response"]')
    .evaluate(async (el: HTMLInputElement) => {
      for (let i = 0; i < 100 && !el.value; i++)
        await new Promise((r) => setTimeout(r, 200));
    })
    .catch(() => {});
  await page.getByRole("button", { name: "યાદી વૉટ્સએપ પર મોકલો" }).click();
  await page.waitForURL(/wa\.me/, { timeout: 15_000 }).catch(() => {});
  await pause(2500);

  await page.goto(`${BASE}/gu/products/toor-dal`);
  await caption(page, "Single-product enquiry form", 800);
  await page
    .getByRole("button", { name: /પૂછપરછ કરો/ })
    .first()
    .click();
  await pause(2500);
  await page.keyboard.press("Escape");
  await pause(600);

  await caption(page, "Switch language: ગુ / EN", 800);
  await page.getByRole("link", { name: /EN/ }).first().click();
  await page.waitForURL(/\/en\//);
  await caption(page, "Same page in English", 2000);

  await page.goto(`${BASE}/en/search?q=oil`);
  await caption(page, "Search in English or Gujarati", 2200);
  await page.goto(`${BASE}/en/offers`);
  await caption(page, "Offers page – banners show and hide by date", 2200);
  await page.goto(`${BASE}/en/contact`);
  await caption(page, "Contact page with enquiry form", 1500);
  await scrollSlowly(page, 1200, 8);
  await caption(
    page,
    "Footer: FSSAI, GSTIN, Privacy Policy on every page",
    2500,
  );

  await finish();
}

// ---------------------------------------------------------------------------
// 2) Admin panel (owner, on a phone at the counter)
// ---------------------------------------------------------------------------
async function recordAdmin(
  browser: Browser,
  email: string,
  password: string,
  customerName: string,
) {
  const { page, finish } = await newRecordedPage(browser, "admin-demo");

  await page.goto(`${BASE}/en/admin/login`);
  await caption(
    page,
    LAPTOP
      ? "Admin panel – owner signs in"
      : "Admin panel – owner signs in on the phone",
    800,
  );
  await page.getByLabel("Email").pressSequentially(email, { delay: 25 });
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/en\/admin$/);
  await page
    .getByRole("dialog", { name: "Payments due" })
    .waitFor({ timeout: 8000 })
    .catch(() => {});
  await caption(
    page,
    "Payment reminder popup: overdue in red, due soon in amber",
    3000,
  );
  await page
    .getByRole("button", { name: "Remind me later" })
    .last()
    .click()
    .catch(() => {});
  await caption(
    page,
    "Dashboard: products, stock, new enquiries, reminders",
    2500,
  );

  await page.goto(`${BASE}/en/admin/quick-update`);
  await caption(page, "Quick Update: search, change price, tap stock", 800);
  await page
    .getByLabel("Search products")
    .pressSequentially("poha", { delay: 90 });
  await pause(800);
  const price = page.getByLabel("Price (₹): Poha 1 kg");
  const old = await price.inputValue();
  await price.fill(String(Number(old) + 2));
  await price.press("Enter");
  await caption(
    page,
    "Saved instantly – the website updates within seconds",
    2000,
  );
  await price.fill(old); // put the price back
  await price.press("Enter");
  await pause(1200);

  await page.goto(`${BASE}/en/admin/enquiries`);
  await caption(
    page,
    "Enquiries: the shopping list just sent from the website",
    2200,
  );
  await page
    .getByRole("link", { name: new RegExp(customerName) })
    .first()
    .click();
  await caption(
    page,
    "List details, approximate total, Reply on WhatsApp",
    2200,
  );
  await scrollSlowly(page, 700);
  await page.getByRole("radio", { name: "Contacted" }).click();
  await page
    .getByLabel("Owner note")
    .pressSequentially("Will pick up on Sunday", { delay: 40 });
  await page.getByRole("button", { name: "Save note" }).click();
  await caption(page, "Mark as Contacted and add a note", 1800);

  await page.goto(`${BASE}/en/admin/products`);
  await caption(page, "Products: search, filter, hidden/featured", 1800);
  await page
    .getByRole("link", { name: /Toor Dal/ })
    .first()
    .click();
  await caption(page, "Edit product: names, sizes, prices, photos", 1500);
  await scrollSlowly(page, 1600, 10);
  await pause(800);

  await page.goto(`${BASE}/en/admin/categories`);
  await caption(page, "Categories: rename, icon, show/hide, reorder", 2200);
  await page.goto(`${BASE}/en/admin/offers`);
  await caption(page, "Offers: banner, link and start/end dates", 2200);
  await page.goto(`${BASE}/en/admin/reminders`);
  await caption(page, "Payment reminders: add, mark paid", 2200);
  await page.goto(`${BASE}/en/admin/settings`);
  await caption(
    page,
    "Shop settings: name, logo, WhatsApp number, hours",
    1500,
  );
  await scrollSlowly(page, 1800, 10);
  await caption(page, "…and delete a customer's data on request", 2500);

  if (LAPTOP) {
    await page.goto(`${BASE}/en/admin`);
    await caption(
      page,
      "On a laptop: sidebar with every section, open website, sign out",
      2500,
    );
  } else {
    await page.goto(`${BASE}/en/admin/more`);
    await caption(page, "More menu – all sections and sign out", 2200);
  }

  await finish();
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const customerName = `Ramesh Patel`;
  const email = `demo-owner-${Date.now()}@example.com`;
  const password = `Demo-${crypto.randomUUID()}`;
  const { data: user, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  await db.from("admin_profiles").insert({
    user_id: user.user.id,
    display_name: "Shop Owner",
    role: "owner",
  });

  const started = new Date().toISOString();
  const browser = await chromium.launch({ slowMo: 120 });
  try {
    await recordWebsite(browser, customerName);
    await recordAdmin(browser, email, password, customerName);
  } finally {
    await browser.close();
    // Remove the demo enquiry and the temporary login.
    await db
      .from("enquiries")
      .delete()
      .eq("customer_name", customerName)
      .gte("created_at", started);
    await db.auth.admin.deleteUser(user.user.id);
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
