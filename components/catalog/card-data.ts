import type { Category, Product } from "@/lib/data/catalog";
import { pick } from "@/lib/i18n/localize";

/** Serializable, already-localized shape passed to the client ProductCard. */
export type CardProduct = {
  id: string;
  slug: string;
  /** Display name in the current language. */
  name: string;
  nameEn: string;
  nameGu: string | null;
  brand: string | null;
  imageUrl: string | null;
  icon: string | null;
  variants: { id: string; label: string; price: number; inStock: boolean }[];
};

export function toCardProduct(
  product: Product,
  locale: string,
  categories: Category[],
): CardProduct {
  const category = categories.find((c) => c.id === product.categoryId);
  return {
    id: product.id,
    slug: product.slug,
    name: pick(locale, product.nameEn, product.nameGu),
    nameEn: product.nameEn,
    nameGu: product.nameGu,
    brand: product.brand,
    imageUrl: product.images[0] ?? null,
    icon: category?.icon ?? null,
    variants: product.variants.map(({ id, label, price, inStock }) => ({
      id,
      label,
      price,
      inStock,
    })),
  };
}
