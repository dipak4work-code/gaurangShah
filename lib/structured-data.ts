/**
 * schema.org JSON-LD builders (pure). GroceryStore for the shop, Product for
 * product pages – deliberately WITHOUT `offers`, because the site has no
 * checkout (prices are indicative; purchase happens in the shop).
 */
import type { Product } from "@/lib/data/catalog";
import type { ShopSettings } from "@/lib/data/shop-settings";
import { WEEKDAYS } from "@/lib/shop/hours";

const DAY_URL: Record<(typeof WEEKDAYS)[number], string> = {
  mon: "https://schema.org/Monday",
  tue: "https://schema.org/Tuesday",
  wed: "https://schema.org/Wednesday",
  thu: "https://schema.org/Thursday",
  fri: "https://schema.org/Friday",
  sat: "https://schema.org/Saturday",
  sun: "https://schema.org/Sunday",
};

type JsonLd = Record<string, unknown>;

/** { postalCode } when the address contains a 6-digit Indian PIN code. */
function pinCode(address: string): { postalCode?: string } {
  const match = /\b[1-9]\d{5}\b/.exec(address);
  return match ? { postalCode: match[0] } : {};
}

export function storeJsonLd(
  shop: ShopSettings,
  locale: "gu" | "en",
  url: string,
): JsonLd {
  // Group days that share the same hours into one specification.
  const groups = new Map<string, string[]>();
  for (const day of WEEKDAYS) {
    const h = shop.workingHours[day];
    if (!h) continue;
    const key = `${h.open}-${h.close}`;
    groups.set(key, [...(groups.get(key) ?? []), DAY_URL[day]]);
  }

  return {
    "@context": "https://schema.org",
    "@type": "GroceryStore",
    "@id": `${url}#store`,
    name: shop.shopName[locale],
    alternateName: locale === "gu" ? shop.shopName.en : shop.shopName.gu,
    url,
    ...(shop.logoUrl ? { logo: shop.logoUrl, image: shop.logoUrl } : {}),
    ...(shop.phone ? { telephone: shop.phone.replace(/\s/g, "") } : {}),
    ...(shop.email ? { email: shop.email } : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: shop.address[locale] || shop.address.en,
      // 6-digit Indian PIN code, if the address contains one.
      ...pinCode(shop.address.en),
      addressRegion: "Gujarat",
      addressCountry: "IN",
    },
    ...(shop.mapLat !== null && shop.mapLng !== null
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: shop.mapLat,
            longitude: shop.mapLng,
          },
        }
      : {}),
    openingHoursSpecification: [...groups].map(([key, days]) => {
      const [opens, closes] = key.split("-");
      return {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: days,
        opens,
        closes,
      };
    }),
    currenciesAccepted: "INR",
    ...(shop.gstin ? { taxID: shop.gstin } : {}),
  };
}

export function productJsonLd(
  product: Product,
  locale: "gu" | "en",
  url: string,
  categoryName: string | null,
  storeUrl: string,
): JsonLd {
  const name =
    locale === "gu" && product.nameGu ? product.nameGu : product.nameEn;
  const description =
    (locale === "gu" ? product.descriptionGu : null) ??
    product.descriptionEn ??
    undefined;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    ...(name !== product.nameEn ? { alternateName: product.nameEn } : {}),
    url,
    ...(description ? { description } : {}),
    ...(product.images.length ? { image: product.images } : {}),
    ...(product.brand
      ? { brand: { "@type": "Brand", name: product.brand } }
      : {}),
    ...(categoryName ? { category: categoryName } : {}),
    // Sold at the shop – link the product to the store instead of an Offer.
    isRelatedTo: { "@id": `${storeUrl}#store` },
  };
}

/** Safe to inline in a <script> tag. */
export function serializeJsonLd(data: JsonLd): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
