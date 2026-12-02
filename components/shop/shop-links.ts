import { isGoogleMapsEmbed } from "@/lib/shop/map";
import type { ShopSettings } from "@/lib/data/shop-settings";

/** Google Maps directions link from coordinates, else from the address. */
export function directionsUrl(
  shop: ShopSettings,
  locale: "gu" | "en",
): string | null {
  if (shop.mapLat !== null && shop.mapLng !== null) {
    return `https://www.google.com/maps/search/?api=1&query=${shop.mapLat},${shop.mapLng}`;
  }
  const address = shop.address[locale] || shop.address.en;
  return address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
    : null;
}

/** Only Google Maps embed URLs are allowed in the iframe. */
export function safeMapEmbedUrl(url: string | null): string | null {
  return url && isGoogleMapsEmbed(url) ? new URL(url).toString() : null;
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
