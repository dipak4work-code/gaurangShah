/** Pure filter/sort helpers for product listings (unit-tested). */

export const SORTS = ["name", "price-asc", "price-desc"] as const;
export type SortKey = (typeof SORTS)[number];

export type ListingOptions = { inStockOnly: boolean; sort: SortKey };

type Listable = {
  nameEn: string;
  nameGu: string | null;
  variants: { price: number; inStock: boolean }[];
};

export function parseListingParams(params: {
  stock?: string | string[];
  sort?: string | string[];
}): ListingOptions {
  const sort = Array.isArray(params.sort) ? params.sort[0] : params.sort;
  const stock = Array.isArray(params.stock) ? params.stock[0] : params.stock;
  return {
    inStockOnly: stock === "1",
    sort: (SORTS as readonly string[]).includes(sort ?? "")
      ? (sort as SortKey)
      : "name",
  };
}

export const isInStock = (p: Listable) => p.variants.some((v) => v.inStock);

/** Lowest price, preferring in-stock variants. */
export function startingPrice(p: Listable): number {
  const pool = p.variants.some((v) => v.inStock)
    ? p.variants.filter((v) => v.inStock)
    : p.variants;
  return Math.min(...pool.map((v) => v.price));
}

export function filterAndSort<T extends Listable>(
  products: T[],
  { inStockOnly, sort }: ListingOptions,
  locale: string,
): T[] {
  const list = inStockOnly ? products.filter(isInStock) : [...products];
  const name = (p: T) => (locale === "gu" && p.nameGu ? p.nameGu : p.nameEn);
  const collator = new Intl.Collator(locale === "gu" ? "gu" : "en", {
    sensitivity: "base",
  });

  return list.sort((a, b) => {
    if (sort === "price-asc") return startingPrice(a) - startingPrice(b);
    if (sort === "price-desc") return startingPrice(b) - startingPrice(a);
    return collator.compare(name(a), name(b));
  });
}
