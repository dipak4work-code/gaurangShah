import "server-only";

import type { Database } from "@/lib/supabase/database.types";
import { createSessionClient } from "@/lib/supabase/server";

import { publicImageUrl } from "./storage";

/**
 * Admin reads go through the signed-in session (RLS: admins see inactive rows
 * too). Never cached – admins must always see the latest data.
 */

type Unit = Database["public"]["Enums"]["unit_type"];

export type AdminVariant = {
  id: string;
  label: string;
  quantity: number;
  unit: Unit;
  price: number;
  inStock: boolean;
  priceUpdatedAt: string;
  sortOrder: number;
};

export type AdminImage = {
  id: string;
  path: string;
  url: string;
  sortOrder: number;
};

export type AdminProduct = {
  id: string;
  slug: string;
  categoryId: string;
  brand: string | null;
  nameEn: string;
  nameGu: string | null;
  descriptionEn: string | null;
  descriptionGu: string | null;
  isFeatured: boolean;
  isActive: boolean;
  updatedAt: string;
  variants: AdminVariant[];
  images: AdminImage[];
};

export type AdminCategory = {
  id: string;
  slug: string;
  nameEn: string;
  nameGu: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
};

const bySort = <T extends { sortOrder: number }>(a: T, b: T) =>
  a.sortOrder - b.sortOrder;

export async function getAdminProducts(): Promise<AdminProduct[]> {
  const db = await createSessionClient();
  const { data, error } = await db
    .from("products")
    .select(
      "id, slug, category_id, brand, name_en, name_gu, description_en, description_gu, is_featured, is_active, updated_at, product_variants (id, label, quantity, unit, price, in_stock, price_updated_at, sort_order), product_images (id, storage_path, sort_order)",
    )
    .order("name_en");
  if (error) throw new Error(`getAdminProducts: ${error.message}`);

  return data.map((p) => ({
    id: p.id,
    slug: p.slug,
    categoryId: p.category_id,
    brand: p.brand,
    nameEn: p.name_en,
    nameGu: p.name_gu,
    descriptionEn: p.description_en,
    descriptionGu: p.description_gu,
    isFeatured: p.is_featured,
    isActive: p.is_active,
    updatedAt: p.updated_at,
    variants: p.product_variants
      .map((v) => ({
        id: v.id,
        label: v.label,
        quantity: Number(v.quantity),
        unit: v.unit,
        price: Number(v.price),
        inStock: v.in_stock,
        priceUpdatedAt: v.price_updated_at,
        sortOrder: v.sort_order,
      }))
      .sort(bySort),
    images: p.product_images
      .map((i) => ({
        id: i.id,
        path: i.storage_path,
        url: publicImageUrl("products", i.storage_path),
        sortOrder: i.sort_order,
      }))
      .sort(bySort),
  }));
}

export async function getAdminProduct(
  id: string,
): Promise<AdminProduct | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await getAdminProducts()).find((p) => p.id === id) ?? null;
}

export async function getAdminCategories(): Promise<AdminCategory[]> {
  const db = await createSessionClient();
  const { data, error } = await db
    .from("categories")
    .select(
      "id, slug, name_en, name_gu, icon, sort_order, is_active, products(count)",
    )
    .order("sort_order")
    .order("name_en");
  if (error) throw new Error(`getAdminCategories: ${error.message}`);
  return data.map((c) => ({
    id: c.id,
    slug: c.slug,
    nameEn: c.name_en,
    nameGu: c.name_gu,
    icon: c.icon,
    sortOrder: c.sort_order,
    isActive: c.is_active,
    productCount: (c.products as unknown as { count: number }[])[0]?.count ?? 0,
  }));
}

export type DashboardStats = {
  products: number;
  activeProducts: number;
  outOfStock: { productId: string; name: string; label: string }[];
  newEnquiries: number;
  newLists: number;
  /** null for staff (owner-only data). */
  reminders: { due: number; overdue: number } | null;
};

export async function getDashboardStats(
  isOwner: boolean,
): Promise<DashboardStats> {
  const db = await createSessionClient();
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
  const in3 = new Date(Date.now() + 3 * 86_400_000).toLocaleDateString(
    "en-CA",
    {
      timeZone: "Asia/Kolkata",
    },
  );

  const [products, singles, lists, reminders] = await Promise.all([
    getAdminProducts(),
    db
      .from("enquiries")
      .select("id", { count: "exact", head: true })
      .eq("status", "new")
      .eq("type", "single"),
    db
      .from("enquiries")
      .select("id", { count: "exact", head: true })
      .eq("status", "new")
      .eq("type", "list"),
    isOwner
      ? db
          .from("payment_reminders")
          .select("due_date")
          .eq("status", "pending")
          .lte("due_date", in3)
      : Promise.resolve(null),
  ]);

  return {
    products: products.length,
    activeProducts: products.filter((p) => p.isActive).length,
    outOfStock: products
      .filter((p) => p.isActive)
      .flatMap((p) =>
        p.variants
          .filter((v) => !v.inStock)
          .map((v) => ({ productId: p.id, name: p.nameEn, label: v.label })),
      ),
    newEnquiries: singles.count ?? 0,
    newLists: lists.count ?? 0,
    reminders: reminders?.data
      ? {
          due: reminders.data.length,
          overdue: reminders.data.filter((r) => r.due_date < today).length,
        }
      : null,
  };
}
