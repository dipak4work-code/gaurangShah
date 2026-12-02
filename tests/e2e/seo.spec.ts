import { expect, test } from "@playwright/test";

const jsonLd = async (page: import("@playwright/test").Page) =>
  (
    await page.locator('script[type="application/ld+json"]').allTextContents()
  ).map((t) => JSON.parse(t) as Record<string, unknown>);

test("product page: canonical, hreflang, Open Graph and Product JSON-LD without offers", async ({
  page,
}) => {
  await page.goto("/gu/products/toor-dal");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/gu\/products\/toor-dal$/,
  );
  for (const [lang, path] of [
    ["gu", "/gu/"],
    ["en", "/en/"],
    ["x-default", "/gu/"],
  ]) {
    await expect(
      page.locator(`link[rel="alternate"][hreflang="${lang}"]`),
    ).toHaveAttribute("href", new RegExp(`${path}products/toor-dal$`));
  }
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    /^તુવેર દાળ \| /,
  );
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute(
    "content",
    "gu_IN",
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /opengraph-image|storage/,
  );

  const [product] = await jsonLd(page);
  expect(product["@type"]).toBe("Product");
  expect(product.name).toBe("તુવેર દાળ");
  expect(product).not.toHaveProperty("offers");
});

test("home and contact carry GroceryStore JSON-LD with opening hours", async ({
  page,
}) => {
  for (const path of ["/en", "/gu/contact"]) {
    await page.goto(path);
    const store = (await jsonLd(page)).find(
      (d) => d["@type"] === "GroceryStore",
    );
    expect(store, path).toBeTruthy();
    expect(store!.openingHoursSpecification).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ "@type": "OpeningHoursSpecification" }),
      ]),
    );
    expect(store!.address).toMatchObject({
      addressCountry: "IN",
      addressRegion: "Gujarat",
    });
  }
});

test("search and My List are not indexed", async ({ page }) => {
  for (const path of ["/en/search?q=dal", "/gu/list"]) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
  }
});

test("robots.txt, sitemap.xml and share image", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /gu/admin");
  expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/);

  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/gu/products/toor-dal</loc>");
  expect(sitemap).toContain('hreflang="en" href="');
  expect(sitemap).not.toContain("/admin");

  const og = await request.get("/gu/opengraph-image");
  expect(og.status()).toBe(200);
  expect(og.headers()["content-type"]).toBe("image/png");
});
