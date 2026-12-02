import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

import { getShopSettings } from "@/lib/data/shop-settings";

/** Absolute base URL of the public site (no trailing slash). */
export function siteBase(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}

/** "/products/toor-dal" → "/gu/products/toor-dal"; "/" → "/gu". */
export function localePath(locale: string, path: string): string {
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/**
 * Per-page metadata: title, description, canonical, hreflang alternates
 * (gu / en / x-default → gu) and Open Graph in the page's language.
 * Images fall back to the site-wide opengraph-image.
 */
export async function seo({
  path,
  title,
  description,
  image,
  noindex = false,
}: {
  path: string;
  /** Page title; the layout template adds " | Shop name". Omit for the home page. */
  title?: string;
  description?: string;
  image?: string | null;
  noindex?: boolean;
}): Promise<Metadata> {
  const [locale, shop] = await Promise.all([getLocale(), getShopSettings()]);
  const shopName = shop.shopName[locale];
  const fullTitle = title ? `${title} | ${shopName}` : shopName;

  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    alternates: {
      canonical: localePath(locale, path),
      languages: {
        gu: localePath("gu", path),
        en: localePath("en", path),
        "x-default": localePath("gu", path),
      },
    },
    openGraph: {
      type: "website",
      siteName: shopName,
      title: fullTitle,
      ...(description ? { description } : {}),
      url: localePath(locale, path),
      locale: locale === "gu" ? "gu_IN" : "en_IN",
      alternateLocale: locale === "gu" ? ["en_IN"] : ["gu_IN"],
      // Explicit image: a page-level openGraph would otherwise drop the
      // inherited opengraph-image.
      images: image
        ? [{ url: image, width: 1200, height: 1200, alt: title ?? shopName }]
        : [
            {
              url: `/${locale}/opengraph-image`,
              width: 1200,
              height: 630,
              alt: shopName,
            },
          ],
    },
    twitter: {
      card: "summary_large_image",
      images: [image ?? `/${locale}/opengraph-image`],
      title: fullTitle,
      ...(description ? { description } : {}),
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
