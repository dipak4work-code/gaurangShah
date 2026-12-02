import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import type { Database } from "@/lib/supabase/database.types";
import { createPublicClient } from "@/lib/supabase/public";

import { TAGS } from "./cache-tags";
import { publicImageUrl } from "./storage";

type Unit = Database["public"]["Enums"]["unit_type"];

export type Category = {
  id: string;
  slug: string;
  nameEn: string;
  nameGu: string | null;
  icon: string | null;
  sortOrder: number;
};

export type Variant = {
  id: string;
  label: string;
  quantity: number;
  unit: Unit;
  price: number;
  inStock: boolean;
  /** ISO timestamp of the last price change. */
  priceUpdatedAt: string;
};

export type Product = {
  id: string;
  slug: string;
  categoryId: string;
  categorySlug: string;
  brand: string | null;
  nameEn: string;
  nameGu: string | null;
  descriptionEn: string | null;
  descriptionGu: string | null;
  isFeatured: boolean;
  /** Public image URLs, in display order. Empty → category placeholder. */
  images: string[];
  /** Sorted by sort_order. Always at least one in practice. */
  variants: Variant[];
};

// Everything the public catalog shows. RLS already limits this to active
// products in active categories (and their variants/images).
const PRODUCT_SELECT = `
  id, slug, category_id, brand, name_en, name_gu, description_en, description_gu, is_featured,
  category:categories!inner (slug),
  product_variants (id, label, quantity, unit, price, in_stock, price_updated_at, sort_order),
  product_images (storage_path, sort_order)
` as const;

type ProductRow = {
  id: string;
  slug: string;
  category_id: string;
  brand: string | null;
  name_en: string;
  name_gu: string | null;
  description_en: string | null;
  description_gu: string | null;
  is_featured: boolean;
  category: { slug: string };
  product_variants: {
    id: string;
    label: string;
    quantity: number;
    unit: Unit;
    price: number;
    in_stock: boolean;
    price_updated_at: string;
    sort_order: number;
  }[];
  product_images: { storage_path: string; sort_order: number }[];
};

const bySortOrder = (a: { sort_order: number }, b: { sort_order: number }) =>
  a.sort_order - b.sort_order;

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    categoryId: row.category_id,
    categorySlug: row.category.slug,
    brand: row.brand,
    nameEn: row.name_en,
    nameGu: row.name_gu,
    descriptionEn: row.description_en,
    descriptionGu: row.description_gu,
    isFeatured: row.is_featured,
    images: [...row.product_images]
      .sort(bySortOrder)
      .map((img) => publicImageUrl("products", img.storage_path)),
    variants: [...row.product_variants].sort(bySortOrder).map((v) => ({
      id: v.id,
      label: v.label,
      quantity: Number(v.quantity),
      unit: v.unit,
      price: Number(v.price),
      inStock: v.in_stock,
      priceUpdatedAt: v.price_updated_at,
    })),
  };
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("categories")
    .select("id, slug, name_en, name_gu, icon, sort_order")
    .order("sort_order")
    .order("name_en");
  if (error) throw new Error(`getCategories: ${error.message}`);

  return data.map((c) => ({
    id: c.id,
    slug: c.slug,
    nameEn: c.name_en,
    nameGu: c.name_gu,
    icon: c.icon,
    sortOrder: c.sort_order,
  }));
}

export async function getCategoryBySlug(
  slug: string,
): Promise<Category | null> {
  return (await getCategories()).find((c) => c.slug === slug) ?? null;
}

/**
 * The whole visible catalog in one cached read. Fine for a few hundred
 * products; listing pages filter and sort this in memory.
 */
export async function getAllProducts(): Promise<Product[]> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("products")
    .select(PRODUCT_SELECT)
    .order("name_en")
    .returns<ProductRow[]>();
  if (error) throw new Error(`getAllProducts: ${error.message}`);

  return data.map(toProduct).filter((p) => p.variants.length > 0);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  return (await getAllProducts()).find((p) => p.slug === slug) ?? null;
}

export async function getFeaturedProducts(): Promise<Product[]> {
  return (await getAllProducts()).filter((p) => p.isFeatured);
}

/** Characters with meaning in PostgREST filters or LIKE patterns. */
function sanitizeSearch(term: string): string {
  return term
    .normalize("NFC")
    .replace(/[%_*,()\\:."']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

/**
 * Search English name, Gujarati name and brand with Postgres ILIKE
 * (trigram-indexed). Cached per term.
 */
export async function searchProducts(term: string): Promise<Product[]> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("hours");

  const q = sanitizeSearch(term);
  if (q.length < 1) return [];
  const pattern = `%${q}%`;

  const { data, error } = await createPublicClient()
    .from("products")
    .select(PRODUCT_SELECT)
    .or(
      `name_en.ilike.${pattern},name_gu.ilike.${pattern},brand.ilike.${pattern}`,
    )
    .order("name_en")
    .limit(60)
    .returns<ProductRow[]>();
  if (error) throw new Error(`searchProducts: ${error.message}`);

  return data.map(toProduct).filter((p) => p.variants.length > 0);
}
