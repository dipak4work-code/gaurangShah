import type { MetadataRoute } from "next";

import { getAllProducts, getCategories } from "@/lib/data/catalog";
import { localePath, siteBase } from "@/lib/seo";

const STATIC_PATHS = [
  "/",
  "/products",
  "/categories",
  "/offers",
  "/about",
  "/contact",
  "/privacy",
];

/** Every public page in both languages, with hreflang alternates. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([
    getAllProducts(),
    getCategories(),
  ]);
  const base = siteBase();

  const entry = (path: string, priority: number, lastModified?: string) =>
    (["gu", "en"] as const).map((locale) => ({
      url: `${base}${localePath(locale, path)}`,
      ...(lastModified ? { lastModified } : {}),
      priority,
      alternates: {
        languages: {
          gu: `${base}${localePath("gu", path)}`,
          en: `${base}${localePath("en", path)}`,
        },
      },
    }));

  return [
    ...STATIC_PATHS.flatMap((p) => entry(p, p === "/" ? 1 : 0.6)),
    ...categories.flatMap((c) => entry(`/categories/${c.slug}`, 0.8)),
    ...products.flatMap((p) =>
      entry(
        `/products/${p.slug}`,
        0.7,
        p.variants
          .map((v) => v.priceUpdatedAt)
          .sort()
          .at(-1),
      ),
    ),
  ];
}
