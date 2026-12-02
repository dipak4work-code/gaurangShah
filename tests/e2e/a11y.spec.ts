import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// WCAG 2.1 A/AA automated checks on the public pages, both languages.
const PAGES = [
  "/gu",
  "/en",
  "/gu/categories",
  "/gu/categories/dal-pulses",
  "/en/products",
  "/gu/products/toor-dal",
  "/en/products/tirupati-oil",
  "/gu/search?q=તુવેર",
  "/gu/offers",
  "/en/about",
  "/gu/contact",
  "/gu/privacy",
  "/en/list",
  "/en/admin/login",
];

for (const path of PAGES) {
  test(`no WCAG A/AA violations: ${path}`, async ({ page }) => {
    await page.goto(path);
    // Not "networkidle": the Turnstile widget (contact form) keeps polling.
    await page.waitForLoadState("load");
    await expect(page.locator("main")).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      // Third-party Cloudflare Turnstile iframe is outside our control.
      .exclude("iframe")
      .analyze();
    const summary = results.violations.map(
      (v) =>
        `${v.id} (${v.impact}): ${v.nodes
          .map((n) => n.target.join(" "))
          .slice(0, 3)
          .join(" | ")}`,
    );
    expect(summary, summary.join("\n")).toEqual([]);
  });
}

test("no WCAG violations with My List filled and the enquiry form open", async ({
  page,
}) => {
  await page.goto("/en/products/toor-dal");
  await page.getByRole("button", { name: "Add to list" }).click();
  await page.goto("/en/list");
  await expect(page.getByText("1 item", { exact: true })).toBeVisible();
  let results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .exclude("iframe")
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);

  await page.goto("/gu/products/toor-dal");
  await page
    .getByRole("button", { name: /પૂછપરછ કરો/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .exclude("iframe")
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});
