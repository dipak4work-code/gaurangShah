import { expect, type Page, test } from "@playwright/test";
import ExcelJS from "exceljs";

import { parseReminderWorkbook } from "@/lib/admin/reminder-sheet";

import { serviceDb } from "./helpers/db";

// Throw-away admin logins for this worker (deleted afterwards).
const PASSWORD = `E2e-${crypto.randomUUID()}`;
const users: { owner: string; staff: string } = { owner: "", staff: "" };
const userIds: string[] = [];
const createdSlugs: string[] = [];
const createdEnquiries: string[] = [];
// Offer titles created by THIS worker – never delete other workers' rows.
const createdOffers: string[] = [];

test.beforeAll(async () => {
  const db = serviceDb();
  for (const role of ["owner", "staff"] as const) {
    const email = `e2e-${role}-${Date.now()}-${Math.round(Math.random() * 1e6)}@example.com`;
    const { data, error } = await db.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
    });
    if (error) throw error;
    userIds.push(data.user.id);
    await db
      .from("admin_profiles")
      .insert({ user_id: data.user.id, display_name: `E2E ${role}`, role });
    users[role] = email;
  }
});

test.afterAll(async () => {
  const db = serviceDb();
  if (createdSlugs.length)
    await db.from("products").delete().in("slug", createdSlugs);
  if (createdEnquiries.length)
    await db.from("enquiries").delete().in("id", createdEnquiries);
  if (createdOffers.length)
    await db.from("offers").delete().in("title_en", createdOffers);
  for (const id of userIds) await db.auth.admin.deleteUser(id);
});

async function signIn(
  page: Page,
  role: "owner" | "staff",
  next = "/en/admin",
  dismissReminders = true,
) {
  if (role === "owner" && dismissReminders) {
    // The seeded overdue reminder opens the payment popup for the owner. Tests
    // that aren't about the popup report it as already seen, so it never
    // appears mid-test and steals focus.
    await page.addInitScript(() => {
      const getItem = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key: string) {
        return key.startsWith("reminder-popup-seen:")
          ? "1"
          : getItem.call(this, key);
      };
    });
  }
  await page.goto(next);
  await expect(page).toHaveURL(/\/en\/admin\/login/);
  await page.getByLabel("Email").fill(users[role]);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  // Wait until the session cookie is set and we've left the login page.
  await expect(page).not.toHaveURL(/\/admin\/login/, { timeout: 15_000 });
}

test("owner sees the payment reminder popup once per login", async ({
  page,
}, testInfo) => {
  // Own reminders, relative to today, so the test doesn't depend on seed dates.
  const tag = `E2E rem ${testInfo.project.name} ${Date.now()}`;
  const day = (offset: number) =>
    new Date(Date.now() + offset * 86_400_000).toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    });
  const db = serviceDb();
  await db.from("payment_reminders").insert([
    { title: `${tag} overdue`, amount: 1000, due_date: day(-2) },
    { title: `${tag} soon`, amount: 2000, due_date: day(2) },
    { title: `${tag} later`, amount: 3000, due_date: day(30) },
  ]);

  try {
    await signIn(page, "owner", "/en/admin", false);
    const popup = page.getByRole("dialog", { name: "Payments due" });
    await expect(popup).toBeVisible();
    const overdue = popup
      .getByRole("listitem")
      .filter({ hasText: `${tag} overdue` });
    await expect(overdue).toContainText("Overdue by 2 days");
    await expect(
      popup.getByRole("listitem").filter({ hasText: `${tag} soon` }),
    ).toContainText("Due in 2 days");
    await expect(popup).not.toContainText(`${tag} later`);

    await popup.getByRole("button", { name: "Remind me later" }).last().click();
    await expect(popup).toBeHidden();
    await page.goto("/en/admin/products");
    await page.goto("/en/admin");
    await expect(
      page.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();
    await expect(
      page.getByRole("dialog", { name: "Payments due" }),
    ).toHaveCount(0);
  } finally {
    await db.from("payment_reminders").delete().like("title", `${tag}%`);
  }
});

test("staff never sees payment reminders", async ({ page }) => {
  await signIn(page, "staff");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("Reminders due")).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Payments due" })).toHaveCount(
    0,
  );
});

test("admin pages require sign-in and reject wrong passwords", async ({
  page,
}) => {
  await page.goto("/en/admin/quick-update");
  await expect(page).toHaveURL(
    /\/en\/admin\/login\?next=%2Fen%2Fadmin%2Fquick-update/,
  );
  await page.getByLabel("Email").fill(users.owner);
  await page.getByLabel("Password").fill("wrong-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
});

test("owner: quick price + stock update shows on the public site", async ({
  page,
}, testInfo) => {
  // Each project edits a different size so parallel runs don't collide.
  const label = testInfo.project.name === "admin-mobile" ? "500 g" : "1 kg";
  const db = serviceDb();
  const { data: v } = await db
    .from("product_variants")
    .select("id, price, in_stock, product:products!inner(slug)")
    .eq("product.slug", "sooji-semolina")
    .eq("label", label)
    .single();
  const newPrice = Number(v!.price) + 7;

  try {
    await signIn(page, "owner", "/en/admin/quick-update");
    await expect(page).toHaveURL(/\/en\/admin\/quick-update$/);
    await page.getByLabel("Search products").fill("sooji");

    const price = page.getByLabel(`Price (₹): Sooji (Semolina) ${label}`);
    await price.fill(String(newPrice));
    await price.press("Enter");
    await expect(
      page.getByText(`Sooji (Semolina) ${label}: ₹${newPrice} saved`),
    ).toBeVisible({ timeout: 10_000 });

    await page
      .getByRole("switch", { name: `In stock: Sooji (Semolina) ${label}` })
      .click();
    await expect(
      page.getByText(`Sooji (Semolina) ${label}: Out of stock`),
    ).toBeVisible({ timeout: 10_000 });

    // The public page shows the change within a few seconds (spec).
    await expect(async () => {
      await page.goto("/en/products/sooji-semolina");
      const row = page
        .getByRole("region", { name: "Sizes and prices" })
        .getByRole("row", { name: new RegExp(label) });
      await expect(row).toContainText(`₹${newPrice}`, { timeout: 1000 });
      await expect(row).toContainText("Out of stock", { timeout: 1000 });
    }).toPass({ timeout: 10_000 });

    // Restore through the UI so the public cache is refreshed as well.
    await page.goto("/en/admin/quick-update");
    await page.getByLabel("Search products").fill("sooji");
    const restore = page.getByLabel(`Price (₹): Sooji (Semolina) ${label}`);
    await restore.fill(String(v!.price));
    await restore.press("Enter");
    await expect(page.getByText(`₹${v!.price} saved`)).toBeVisible({
      timeout: 10_000,
    });
    await page
      .getByRole("switch", { name: `In stock: Sooji (Semolina) ${label}` })
      .click();
    await expect(
      page.getByText(`Sooji (Semolina) ${label}: In stock`),
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await db
      .from("product_variants")
      .update({ price: v!.price, in_stock: v!.in_stock })
      .eq("id", v!.id);
  }
});

test("owner: create a product, see it on the site, then delete it", async ({
  page,
}, testInfo) => {
  const name = `E2E Test Product ${testInfo.project.name} ${Date.now()}`;
  const slug = name.toLowerCase().replace(/\s+/g, "-");
  createdSlugs.push(slug);

  await signIn(page, "owner", "/en/admin/products/new");
  await page.getByLabel("Name (English)").fill(name);
  await page.getByLabel("Name (Gujarati)").fill("ટેસ્ટ વસ્તુ");
  await page.getByLabel("Category").selectOption({ label: "Rice" });
  await page.getByLabel("Size label").fill("2 kg");
  await page.getByLabel("Quantity").fill("2");
  await page.getByLabel("Price (₹)").fill("123");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Product created")).toBeVisible({
    timeout: 10_000,
  });
  await expect(page).toHaveURL(/\/en\/admin\/products\/[0-9a-f-]{36}$/, {
    timeout: 15_000,
  });

  const adminUrl = page.url();
  await expect(async () => {
    await page.goto(`/gu/products/${slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "ટેસ્ટ વસ્તુ",
      { timeout: 1000 },
    );
  }).toPass({ timeout: 10_000 });
  await expect(page.getByText("₹123").first()).toBeVisible();

  await page.goto(adminUrl);
  await page.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page).toHaveURL(/\/en\/admin\/products$/, { timeout: 15_000 });
  const { data } = await serviceDb()
    .from("products")
    .select("id")
    .eq("slug", slug);
  expect(data).toHaveLength(0);
});

test("staff: no delete button and no owner-only sections", async ({ page }) => {
  await signIn(page, "staff");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  const { data: p } = await serviceDb()
    .from("products")
    .select("id")
    .eq("slug", "toor-dal")
    .single();
  await page.goto(`/en/admin/products/${p!.id}`);
  await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);

  await page.goto("/en/admin/reminders");
  await expect(page).toHaveURL(/\/en\/admin\?error=owner-only/);

  await page.goto("/en/admin/more");
  await expect(
    page.getByRole("link", { name: "Payment reminders" }),
  ).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Shop settings" })).toHaveCount(
    0,
  );
});

test("sign out returns to the login page", async ({ page }) => {
  await signIn(page, "staff");
  await page.goto("/en/admin/more");
  await page.getByRole("button", { name: "Sign out" }).last().click();
  await expect(page).toHaveURL(/\/en\/admin\/login$/);
  await page.goto("/en/admin");
  await expect(page).toHaveURL(/\/en\/admin\/login/);
});

async function seedEnquiry(
  name: string,
  mobile: string,
  locale: "gu" | "en" = "gu",
) {
  const { data, error } = await serviceDb().rpc("create_enquiry", {
    p_enquiry: {
      type: "list",
      customer_name: name,
      mobile,
      consent: true,
      locale,
    },
    p_items: [
      { product_name: "Toor Dal", variant_label: "1 kg", qty: 2, price: 165 },
    ],
  });
  if (error) throw error;
  createdEnquiries.push(data![0].id);
  return data![0];
}

test("staff: find an enquiry, reply on WhatsApp, update status and note", async ({
  page,
}, testInfo) => {
  const name = `E2E ops ${testInfo.project.name} ${Date.now()}`;
  const { id, ref } = await seedEnquiry(name, "9876543210", "gu");

  await signIn(page, "staff", "/en/admin/enquiries");
  await page.getByPlaceholder("Name or mobile").fill(name);
  await page.getByRole("button", { name: "Filter" }).click();
  await page.getByRole("link", { name: new RegExp(name) }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    `Shopping list #${ref}`,
  );
  await expect(
    page.getByText("Approximate total").or(page.getByText("₹330")),
  ).toBeVisible();
  const href = (await page
    .getByRole("link", { name: "Reply on WhatsApp" })
    .getAttribute("href"))!;
  expect(href).toMatch(/^https:\/\/wa\.me\/919876543210\?text=/);
  expect(new URL(href).searchParams.get("text")).toMatch(
    new RegExp(`^નમસ્તે ${name}, .* #${ref} `),
  );

  await page.getByRole("radio", { name: "Contacted" }).click();
  await expect(page.getByText("Marked as Contacted")).toBeVisible({
    timeout: 10_000,
  });
  await page.getByLabel("Owner note").fill("Will pick up on Sunday");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByText("Note saved")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0); // owner only

  const { data } = await serviceDb()
    .from("enquiries")
    .select("status, owner_note")
    .eq("id", id)
    .single();
  expect(data).toEqual({
    status: "contacted",
    owner_note: "Will pick up on Sunday",
  });
});

test("owner: an offer goes live on the website, then is removed", async ({
  page,
}, testInfo) => {
  const title = `E2E Offer ${testInfo.project.name} ${Date.now()}`;
  createdOffers.push(title);
  // Offers are cached for up to 1 minute; if another worker edits offers at the
  // same moment, the public page can take until that refresh to update.
  test.setTimeout(180_000);
  await signIn(page, "owner", "/en/admin/offers");
  await page.getByRole("button", { name: "Add offer" }).click();
  await page.getByLabel("Title (English)").fill(title);
  await page.getByLabel("Title (Gujarati)").fill("ટેસ્ટ ઓફર");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Offer saved")).toBeVisible({ timeout: 10_000 });
  await expect(
    page.getByRole("listitem").filter({ hasText: title }),
  ).toContainText("Live", { timeout: 15_000 });

  await expect(async () => {
    await page.goto("/en/offers");
    await expect(page.getByText(title)).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 75_000 });

  await page.goto("/en/admin/offers");
  await page.getByRole("button", { name: `Delete: ${title}` }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("Offer deleted")).toBeVisible({
    timeout: 10_000,
  });
  await expect(async () => {
    await page.goto("/en/offers");
    await expect(page.getByText(title)).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 75_000 });
});

test("owner: WhatsApp number change reaches the public site", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "admin-desktop",
    "edits global settings – run once",
  );
  const db = serviceDb();
  const { data: before } = await db
    .from("shop_settings")
    .select("whatsapp_number")
    .single();
  const original = before!.whatsapp_number;
  const testNumber = `9199${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  let restored = false;

  try {
    await signIn(page, "owner", "/en/admin/settings");
    const field = page.getByLabel("WhatsApp number");
    // Right after a page load a fill can occasionally append instead of
    // replace; retry until the field holds exactly the value.
    const fillExactly = (value: string) =>
      expect(async () => {
        await field.fill(value);
        await expect(field).toHaveValue(value, { timeout: 1000 });
      }).toPass({ timeout: 10_000 });
    await fillExactly(testNumber);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Settings saved")).toBeVisible({
      timeout: 10_000,
    });
    await expect(async () => {
      await page.goto("/en/contact");
      await expect(
        page.locator(`main a[href^="https://wa.me/${testNumber}"]`).first(),
      ).toBeVisible({
        timeout: 1000,
      });
    }).toPass({ timeout: 15_000 });

    // Restore through the UI so the public pages are refreshed too.
    await page.goto("/en/admin/settings");
    await fillExactly(original);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Settings saved")).toBeVisible({
      timeout: 10_000,
    });
    restored = true;
  } finally {
    if (!restored) {
      await db
        .from("shop_settings")
        .update({ whatsapp_number: original })
        .eq("singleton", true);
    }
  }
});

test("owner: delete all data for a customer's mobile number", async ({
  page,
}, testInfo) => {
  const mobile =
    testInfo.project.name === "admin-mobile" ? "9000000001" : "9000000002";
  await seedEnquiry(`E2E dpdp ${Date.now()}`, mobile);
  await seedEnquiry(`E2E dpdp ${Date.now()}-2`, mobile, "en");

  await signIn(page, "owner", "/en/admin/settings");
  await page.getByLabel("Customer mobile number").fill(`+91 ${mobile}`);
  await page.getByRole("button", { name: "Find" }).click();
  await expect(
    page.getByText("2 enquiries found for this number."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete permanently" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete permanently" })
    .click();
  await expect(page.getByText("2 enquiries deleted.")).toBeVisible();

  const { count } = await serviceDb()
    .from("enquiries")
    .select("id", { count: "exact", head: true })
    .eq("mobile", mobile);
  expect(count).toBe(0);
});

// ---------------------------------------------------------------------------
// Payment reminders: Excel bulk add + download
// ---------------------------------------------------------------------------

async function xlsxBuffer(rows: (string | number)[][]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Reminders");
  ws.addRows(rows);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

test("owner bulk-adds reminders from Excel with a preview", async ({
  page,
}) => {
  const db = serviceDb();
  const tag = `E2E-XLS-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
  try {
    // One reminder already exists → the same row in the file is a duplicate.
    await db.from("payment_reminders").insert({
      title: `${tag} Existing`,
      amount: 500,
      due_date: "2027-03-01",
    });

    const file = await xlsxBuffer([
      ["Title", "Amount (₹)", "Due date", "Note"],
      [`${tag} Alpha`, "₹1,250.50", "15/01/2027", "first"],
      [`${tag} Beta`, 800, "2027-02-10", ""],
      [`${tag} Existing`, 500, "01/03/2027", ""],
      [`${tag} Broken`, "abc", "15/01/2027", ""],
    ]);

    await signIn(page, "owner", "/en/admin/reminders");
    await page.getByRole("button", { name: "Add from Excel" }).click();
    await page.getByTestId("reminder-file").setInputFiles({
      name: "reminders.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: file,
    });

    await expect(
      page.getByText(
        "2 ready to add · 1 duplicate (skipped) · 1 row with a problem (skipped)",
      ),
    ).toBeVisible();
    await expect(page.getByText("Amount is not a valid number")).toBeVisible();
    // Nothing is saved until the owner confirms.
    const { count: before } = await db
      .from("payment_reminders")
      .select("id", { count: "exact", head: true })
      .like("title", `${tag}%`);
    expect(before).toBe(1);

    await page.getByRole("button", { name: "Add 2 reminders" }).click();
    await expect(page.getByText("2 reminders added, 2 skipped")).toBeVisible();
    await expect(page.getByText(`${tag} Alpha`)).toBeVisible();
    await expect(page.getByText(`${tag} Beta`)).toBeVisible();

    const { data } = await db
      .from("payment_reminders")
      .select("title, amount, due_date, status")
      .like("title", `${tag}%`)
      .order("title");
    expect(data?.map((r) => [r.title, Number(r.amount), r.due_date])).toEqual([
      [`${tag} Alpha`, 1250.5, "2027-01-15"],
      [`${tag} Beta`, 800, "2027-02-10"],
      [`${tag} Existing`, 500, "2027-03-01"],
    ]);
  } finally {
    await db.from("payment_reminders").delete().like("title", `${tag}%`);
  }
});

test("owner downloads reminders and the template as Excel", async ({
  page,
}) => {
  const db = serviceDb();
  const tag = `E2E-DL-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
  try {
    await db
      .from("payment_reminders")
      .insert({ title: `${tag} Due`, amount: 99.5, due_date: "2027-04-05" });
    await signIn(page, "owner", "/en/admin/reminders");

    const exported = await page.request.get("/api/admin/reminders/export");
    expect(exported.status()).toBe(200);
    expect(exported.headers()["content-disposition"]).toMatch(
      /payment-reminders-\d{4}-\d{2}-\d{2}\.xlsx/,
    );
    const rows = await parseReminderWorkbook(await exported.body());
    expect(
      rows.some((r) => String(r.title) === `${tag} Due` && r.amount === 99.5),
    ).toBe(true);

    const template = await page.request.get("/api/admin/reminders/template");
    expect(template.status()).toBe(200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await template.body()) as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Reminders",
      "Instructions",
    ]);
  } finally {
    await db.from("payment_reminders").delete().like("title", `${tag}%`);
  }
});

test("Excel reminder endpoints are owner-only", async ({ page, request }) => {
  for (const path of [
    "/api/admin/reminders/export",
    "/api/admin/reminders/template",
  ]) {
    expect((await request.get(path)).status()).toBe(401);
  }
  expect(
    (
      await request.post("/api/admin/reminders/import", {
        multipart: {
          file: { name: "a.xlsx", mimeType: "x", buffer: Buffer.from("x") },
        },
      })
    ).status(),
  ).toBe(401);

  await signIn(page, "staff");
  for (const path of [
    "/api/admin/reminders/export",
    "/api/admin/reminders/template",
  ]) {
    expect((await page.request.get(path)).status()).toBe(403);
  }
  const res = await page.request.post("/api/admin/reminders/import", {
    multipart: {
      file: { name: "a.xlsx", mimeType: "x", buffer: Buffer.from("x") },
    },
  });
  expect(res.status()).toBe(403);
});

test("a non-Excel file is rejected with a clear message", async ({ page }) => {
  await signIn(page, "owner", "/en/admin/reminders");
  await page.getByRole("button", { name: "Add from Excel" }).click();
  await page.getByTestId("reminder-file").setInputFiles({
    name: "notes.xlsx",
    mimeType: "text/plain",
    buffer: Buffer.from("this is not a spreadsheet"),
  });
  await expect(
    page.getByText("This is not an Excel (.xlsx) file"),
  ).toBeVisible();
});
