import { expect, test } from "@playwright/test";

test.describe("layout shell", () => {
  test("first visit lands on Gujarati even with an English browser", async ({
    browser,
  }) => {
    const context = await browser.newContext({ locale: "en-IN" });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page).toHaveURL(/\/gu\/?$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "gu");
    await context.close();
  });

  test("language switch goes to English and is remembered", async ({
    page,
  }) => {
    await page.goto("/gu");
    await page.getByRole("link", { name: "View in English" }).click();
    await expect(page).toHaveURL(/\/en\/?$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    // A bare URL now resolves to the remembered language.
    await page.goto("/");
    await expect(page).toHaveURL(/\/en\/?$/);
  });

  test("footer shows FSSAI, GSTIN and Privacy Policy", async ({ page }) => {
    await page.goto("/en");
    const footer = page.locator("footer");
    await expect(footer).toContainText("FSSAI");
    await expect(footer).toContainText("GSTIN");
    await expect(
      footer.getByRole("link", { name: "Privacy Policy" }),
    ).toBeVisible();
  });

  test("unknown pages show the localized not-found page", async ({ page }) => {
    const res = await page.goto("/en/does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible();
  });
});

test.describe("mobile", () => {
  test.skip(({ isMobile }) => !isMobile, "mobile-only layout");

  test("bottom nav is visible with a WhatsApp link; floating button hidden", async ({
    page,
  }) => {
    await page.goto("/en");
    const nav = page.getByRole("navigation", { name: "Quick navigation" });
    await expect(nav).toBeVisible();
    for (const name of ["Home", "Categories", "Search"]) {
      await expect(nav.getByRole("link", { name })).toBeVisible();
    }
    await expect(nav.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute(
      "href",
      /^https:\/\/wa\.me\/\d+$/,
    );
    await expect(
      page.getByRole("link", { name: "Chat with us on WhatsApp" }),
    ).toBeHidden();
  });
});

test.describe("desktop", () => {
  test.skip(({ isMobile }) => isMobile, "desktop-only layout");

  test("floating WhatsApp button shows; bottom nav hidden", async ({
    page,
  }) => {
    await page.goto("/en");
    await expect(
      page.getByRole("link", { name: "Chat with us on WhatsApp" }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Quick navigation" }),
    ).toBeHidden();
  });
});
