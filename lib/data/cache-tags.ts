/**
 * Cache tags for `"use cache"` data. Admin Server Actions call
 * `revalidateTag(TAGS.x, "max")` after saving so public pages update in seconds.
 */
export const TAGS = {
  catalog: "catalog", // categories, products, variants, images
  offers: "offers",
  shopSettings: "shop-settings",
} as const;
