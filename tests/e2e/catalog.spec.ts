import { expect, test } from "@playwright/test";

// Runs against the seeded catalog (supabase/seed.sql).

test.describe("home", () => {
  test("shows offer, categories, featured items and shop status", async ({
    page,
  }) => {
    await page.goto("/en");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Welcome",
    );

    const offers = page.getByRole("region", { name: "Today's offers" });
    await expect(offers).toContainText("Monthly ration offer");
    // The seeded future offer must not show yet.
    await expect(page.getByText("Uttarayan special")).toHaveCount(0);

    const categories = page.getByRole("region", { name: "Shop by category" });
    await expect(categories.getByRole("link")).toHaveCount(8); // 7 tiles + "See all"
    await expect(
      categories.getByRole("link", { name: "Cattle Feed" }),
    ).toBeVisible();

    await expect(
      page.getByRole("region", { name: "Popular items" }),
    ).toContainText("Toor Dal");
    await expect(page.getByText(/^(Open now|Closed now)$/)).toBeVisible();
  });

  test("Gujarati home shows Gujarati category names", async ({ page }) => {
    await page.goto("/gu");
    await expect(
      page.getByRole("link", { name: "દાળ અને કઠોળ" }).first(),
    ).toBeVisible();
  });
});

test.describe("category listing", () => {
  test("filters, sorts and switches sizes", async ({ page }) => {
    await page.goto("/en/categories/dal-pulses");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Dal & Pulses",
    );
    // The controls work once the page's JavaScript has loaded.
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("status")).toHaveText("4 products");

    await page.getByLabel("Sort by").selectOption("price-desc");
    await expect(page).toHaveURL(/sort=price-desc/);
    await expect(page.getByRole("article").first()).toContainText("Toor Dal");

    await page.getByLabel("In stock only").check();
    await expect(page).toHaveURL(/stock=1/);

    const toor = page.getByRole("article").filter({ hasText: "Toor Dal" });
    await toor.getByRole("radio", { name: "1 kg" }).click();
    await expect(toor.getByRole("radio", { name: "1 kg" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(toor).toContainText("₹165");
  });

  test("category chips navigate between categories", async ({ page }) => {
    await page.goto("/en/products");
    await expect(page.getByRole("status")).toHaveText("20 products");
    await page
      .getByRole("navigation", { name: "Categories" })
      .getByRole("link", { name: "Edible Oil" })
      .click();
    await expect(page).toHaveURL(/\/en\/categories\/edible-oil/, {
      timeout: 10_000,
    });
    await expect(page.getByRole("status")).toHaveText("4 products");
  });
});

test.describe("product details", () => {
  test("shows every size, price date, notice and WhatsApp share", async ({
    page,
  }) => {
    await page.goto("/en/products/toor-dal");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Toor Dal",
    );
    const sizes = page.getByRole("region", { name: "Sizes and prices" });
    await expect(sizes.getByRole("row")).toHaveCount(4); // header + 3 sizes
    await expect(sizes).toContainText("Price as on");
    await expect(
      page.getByText(
        "Prices may change. Please confirm the final price at the shop.",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Share on WhatsApp" }),
    ).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=.*toor-dal/);
  });

  test("Gujarati page shows the Gujarati name and English below it", async ({
    page,
  }) => {
    await page.goto("/gu/products/toor-dal");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("તુવેર દાળ");
    await expect(page.getByText("Toor Dal", { exact: true })).toBeVisible();
  });

  // Unknown slugs: Partial Prerendering streams the route shell first, so the
  // very first hit is a 200 with noindex + the not-found page; once cached, 404.
  for (const path of [
    "/en/categories/no-such-category",
    "/en/products/no-such-product",
  ]) {
    test(`unknown ${path.split("/")[2]} shows not-found and is never indexed`, async ({
      page,
    }) => {
      const first = await page.goto(path);
      expect([200, 404]).toContain(first?.status());
      await expect(
        page.getByRole("heading", { name: "Page not found" }),
      ).toBeVisible();
      await expect(
        page.locator('meta[name="robots"][content*="noindex"]').first(),
      ).toBeAttached();

      const again = await page.goto(path);
      expect(again?.status()).toBe(404);
    });
  }
});

test.describe("search", () => {
  for (const [q, expected] of [
    ["toor", "Toor Dal"],
    ["તુવેર", "Toor Dal"],
    ["shriji", "Shriji Makai Bhardo"],
  ] as const) {
    test(`finds "${q}"`, async ({ page }) => {
      await page.goto(`/en/search?q=${encodeURIComponent(q)}`);
      await expect(page.getByRole("status")).toContainText("1 result");
      await expect(page.getByRole("article")).toContainText(expected);
    });
  }

  test("search box on the home page submits to the search page", async ({
    page,
  }) => {
    await page.goto("/en");
    const box = page.getByRole("searchbox", { name: "Search products" });
    await box.fill("oil");
    await box.press("Enter");
    await expect(page).toHaveURL(/\/en\/search\?q=oil/);
    await expect(page.getByRole("status")).toContainText("results");
  });
});

test.describe("info pages", () => {
  test("offers, about, contact and privacy render", async ({ page }) => {
    await page.goto("/en/offers");
    await expect(
      page.getByText("Monthly ration offer on dal & pulses"),
    ).toBeVisible();

    await page.goto("/en/about");
    await expect(
      page.getByRole("heading", { name: "Why shop with us" }),
    ).toBeVisible();

    await page.goto("/en/contact");
    await expect(page.locator('main a[href^="tel:"]').first()).toBeVisible();

    await page.goto("/gu/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "ગોપનીયતા નીતિ",
    );
    await expect(page.getByText(/12 મહિના/)).toBeVisible();
  });
});

test.describe("layout", () => {
  for (const path of [
    "/gu",
    "/gu/products",
    "/gu/products/toor-dal",
    "/en/search?q=oil",
  ]) {
    test(`${path} has no horizontal page scroll`, async ({ page }) => {
      await page.goto(path);
      const [scrollW, clientW] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(scrollW).toBeLessThanOrEqual(clientW);
    });
  }
});

test("category tiles on the Categories page open that category", async ({
  page,
}) => {
  await page.goto("/en/categories");
  await page.getByRole("link", { name: "Cattle Feed" }).first().click();
  await expect(page).toHaveURL(/\/en\/categories\/cattle-feed$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Cattle Feed",
  );
});
