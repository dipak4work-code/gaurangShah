import { expect, type Page, test } from "@playwright/test";

import { deleteTestEnquiries, serviceDb, testCustomer } from "./helpers/db";

test.afterAll(async () => {
  await deleteTestEnquiries();
});

/** Turnstile (Cloudflare test key) puts its token into a hidden input. */
async function waitForCaptcha(page: Page) {
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(
    /.+/,
    {
      timeout: 20_000,
    },
  );
}

async function fillCustomer(page: Page, name: string) {
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Mobile number").fill("+91 98765 43210");
  await page.getByRole("checkbox").check();
}

/** Capture the WhatsApp hand-off instead of leaving the site. */
async function captureWhatsApp(page: Page) {
  const captured = { url: "" };
  await page.route("https://wa.me/**", (route) => {
    captured.url = route.request().url();
    return route.fulfill({ status: 200, body: "whatsapp" });
  });
  return captured;
}

test.describe("single enquiry", () => {
  test("validates in the visitor's language", async ({ page }) => {
    await page.goto("/gu/products/toor-dal");
    await page
      .getByRole("button", { name: /પૂછપરછ કરો/ })
      .first()
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "પૂછપરછ મોકલો" }).click();
    await expect(dialog.getByText("કૃપા કરીને તમારું નામ લખો.")).toBeVisible();
    await expect(
      dialog.getByText("કૃપા કરીને સાચો 10 અંકનો મોબાઇલ નંબર લખો."),
    ).toBeVisible();
    await expect(
      dialog.getByText("સંમતિ માટે કૃપા કરીને બૉક્સ ટિક કરો."),
    ).toBeVisible();
  });

  test("saves the enquiry and offers WhatsApp", async ({ page }) => {
    const name = testCustomer("single");
    await page.goto("/en/products/toor-dal");
    await page.getByRole("radio", { name: "1 kg" }).click();
    await page
      .getByRole("button", { name: "Enquire about Toor Dal 1 kg" })
      .click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("About: Toor Dal (1 kg)");
    await fillCustomer(page, name);
    await dialog.getByLabel("Message (optional)").fill("Is it fresh stock?");
    await waitForCaptcha(page);
    await dialog.getByRole("button", { name: "Send enquiry" }).click();

    await expect(
      dialog.getByText(/Thank you! We received your enquiry #\d+\./),
    ).toBeVisible();
    const href = (await dialog
      .getByRole("link", { name: "Also chat on WhatsApp" })
      .getAttribute("href"))!;
    expect(href).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    expect(new URL(href).searchParams.get("text")).toMatch(
      /^Hi, I am interested in Toor Dal \(1 kg\)\.\nIs it fresh stock\?\nEnquiry #\d+$/,
    );

    const { data } = await serviceDb()
      .from("enquiries")
      .select(
        "type, mobile, message, consent, locale, status, enquiry_items(product_name_snapshot, variant_label_snapshot, qty)",
      )
      .eq("customer_name", name)
      .single();
    expect(data).toMatchObject({
      type: "single",
      mobile: "9876543210",
      message: "Is it fresh stock?",
      consent: true,
      locale: "en",
      status: "new",
      enquiry_items: [
        {
          product_name_snapshot: "Toor Dal",
          variant_label_snapshot: "1 kg",
          qty: 1,
        },
      ],
    });
  });

  test("contact page sends a general enquiry", async ({ page }) => {
    const name = testCustomer("contact");
    await page.goto("/en/contact");
    const form = page.getByRole("region", { name: "Send us a message" });
    await fillCustomer(page, name);
    await form.getByLabel("Message (optional)").fill("Do you deliver?");
    await waitForCaptcha(page);
    await form.getByRole("button", { name: "Send enquiry" }).click();
    await expect(form.getByText(/We received your enquiry #\d+/)).toBeVisible();
  });
});

test.describe("My List", () => {
  test("browse → add to list → send on WhatsApp", async ({ page }) => {
    const name = testCustomer("list");
    await page.goto("/en/categories/dal-pulses");

    const toor = page.getByRole("article").filter({ hasText: "Toor Dal" });
    await toor.getByRole("radio", { name: "1 kg" }).click();
    await toor.getByRole("button", { name: "Increase quantity" }).click();
    await toor.getByRole("button", { name: "Add to list" }).click();
    await expect(page.getByText("Added to My List")).toBeVisible();

    const chana = page.getByRole("article").filter({ hasText: "Chana Dal" });
    await chana.getByRole("button", { name: "Add to list" }).click();

    await page.goto("/en/list");
    await expect(page.getByText("2 items", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("listitem").filter({ hasText: "Toor Dal" }),
    ).toContainText("₹330");
    await expect(
      page.getByText("Approximate total (confirm at shop)"),
    ).toBeVisible();
    await expect(page.getByText("₹380", { exact: true })).toBeVisible(); // 2 × 165 + 1 × 50

    const wa = await captureWhatsApp(page);
    await fillCustomer(page, name);
    await waitForCaptcha(page);
    await page.getByRole("button", { name: "Send list on WhatsApp" }).click();
    await expect
      .poll(() => wa.url, { timeout: 15_000 })
      .toMatch(/^https:\/\/wa\.me\/\d+\?text=/);

    expect(new URL(wa.url).searchParams.get("text")).toMatch(
      /^Hi, I would like these items:\n1\) Toor Dal 1 kg x 2\n2\) Chana Dal 500 g x 1\nName: E2E list .+\nMobile: 9876543210\nEnquiry #\d+$/,
    );

    const { data } = await serviceDb()
      .from("enquiries")
      .select("type, enquiry_items(product_name_snapshot, qty)")
      .eq("customer_name", name)
      .single();
    expect(data?.type).toBe("list");
    expect(data?.enquiry_items).toHaveLength(2);
  });

  test("Gujarati list message and badge count", async ({ page, isMobile }) => {
    const name = testCustomer("listgu");
    await page.goto("/gu/products/jaggery");
    await page.getByRole("button", { name: "યાદીમાં ઉમેરો" }).click();
    if (isMobile) {
      await expect(
        page.getByRole("link", { name: "મારી યાદી, 1 વસ્તુ" }),
      ).toBeVisible();
    }
    await page.goto("/gu/list");

    const wa = await captureWhatsApp(page);
    await page.getByLabel("તમારું નામ").fill(name);
    await page.getByLabel("મોબાઇલ નંબર").fill("9876543210");
    await page.getByRole("checkbox").check();
    await waitForCaptcha(page);
    await page.getByRole("button", { name: "યાદી વૉટ્સએપ પર મોકલો" }).click();
    await expect.poll(() => wa.url, { timeout: 15_000 }).not.toBe("");
    expect(new URL(wa.url).searchParams.get("text")).toMatch(
      /^નમસ્તે, મારે આ વસ્તુઓ જોઈએ છે:\n1\) ગોળ 500 g x 1\n/,
    );
  });

  test("re-checks a saved list: removes missing items and updates prices", async ({
    page,
  }) => {
    const { data: v } = await serviceDb()
      .from("product_variants")
      .select("id, price, product:products!inner(id, slug)")
      .eq("product.slug", "sooji-semolina")
      .eq("label", "1 kg")
      .single();

    await page.addInitScript(
      ({ variantId, productId }) => {
        const gone = "00000000-0000-4000-8000-000000000000";
        const items = {
          [variantId]: {
            variantId,
            productId,
            slug: "sooji-semolina",
            nameEn: "Sooji (Semolina)",
            nameGu: "સોજી",
            label: "1 kg",
            price: 1,
            qty: 1,
            addedAt: 1,
          },
          [gone]: {
            variantId: gone,
            productId: "x",
            slug: "gone",
            nameEn: "Discontinued",
            nameGu: null,
            label: "1 kg",
            price: 10,
            qty: 1,
            addedAt: 2,
          },
        };
        localStorage.setItem(
          "kirana-my-list",
          JSON.stringify({ state: { items }, version: 1 }),
        );
      },
      { variantId: v!.id, productId: v!.product.id },
    );
    await page.goto("/en/list");
    const notice = page
      .getByRole("status")
      .filter({ hasText: "Some items changed" });
    await expect(notice).toContainText(
      "1 item is no longer available and was removed.",
    );
    await expect(notice).toContainText(
      `Sooji (Semolina) 1 kg: price is now ₹${v!.price}.`,
    );
    await expect(page.getByText("Discontinued")).toHaveCount(0);
    await expect(page.getByText("1 item", { exact: true })).toBeVisible();
  });

  test("empty list shows a friendly prompt", async ({ page }) => {
    await page.goto("/en/list");
    await expect(page.getByText("Your list is empty.")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Browse categories" }),
    ).toBeVisible();
  });
});
