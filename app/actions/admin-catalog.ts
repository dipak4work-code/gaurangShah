"use server";

import { z } from "zod";

import { assertAdmin } from "@/lib/auth/admin";
import { TAGS } from "@/lib/data/cache-tags";
import {
  type ActionResult,
  dbError,
  fail,
  issuesToFields,
  refreshPublicSite,
} from "@/lib/server/public-refresh";
import { createSessionClient } from "@/lib/supabase/server";
import {
  categorySchema,
  type CategoryInput,
  productSchema,
  type ProductInput,
  quickUpdateSchema,
} from "@/lib/validation/admin";

/**
 * Admin catalog mutations. Every action checks the admin session, writes with
 * the admin's own Supabase session (RLS enforces owner/staff rules again), and
 * refreshes the public site (see refreshPublicSite).
 */

/** Category changes show on the home grid, category index and listings. */
const CATEGORY_PATHS = ["/", "/categories", "/products"];

/** Public paths that show a given product (home shows featured items). */
async function productPaths(
  db: Awaited<ReturnType<typeof createSessionClient>>,
  productId: string,
) {
  const { data } = await db
    .from("products")
    .select("slug, category:categories(slug)")
    .eq("id", productId)
    .maybeSingle();
  if (!data) return [];
  return [
    "/",
    "/products",
    `/products/${data.slug}`,
    ...(data.category ? [`/categories/${data.category.slug}`] : []),
  ];
}

async function guard(owner = false): Promise<string | null> {
  try {
    await assertAdmin(owner);
    return null;
  } catch {
    return owner ? "ownerOnly" : "error";
  }
}

// ---------------------------------------------------------------------------
// Quick Update
// ---------------------------------------------------------------------------

export async function quickUpdateVariant(input: {
  id: string;
  price?: number;
  inStock?: boolean;
}): Promise<ActionResult<{ priceUpdatedAt: string }>> {
  const denied = await guard();
  if (denied) return fail(denied);
  const parsed = quickUpdateSchema.safeParse(input);
  if (!parsed.success) return fail("invalidPrice");

  const db = await createSessionClient();
  const patch: { price?: number; in_stock?: boolean } = {};
  if (parsed.data.price !== undefined)
    patch.price = Math.round(parsed.data.price * 100) / 100;
  if (parsed.data.inStock !== undefined) patch.in_stock = parsed.data.inStock;

  const { data, error } = await db
    .from("product_variants")
    .update(patch)
    .eq("id", parsed.data.id)
    .select("price_updated_at, product_id")
    .single();
  if (error) return fail(dbError(error, "quickUpdateVariant"));

  await refreshPublicSite(
    [TAGS.catalog],
    await productPaths(db, data.product_id),
  );
  return { ok: true, data: { priceUpdatedAt: data.price_updated_at } };
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export async function saveProduct(
  input: ProductInput,
): Promise<ActionResult<{ id: string }>> {
  const denied = await guard();
  if (denied) return fail(denied);
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", issuesToFields(parsed.error));
  const p = parsed.data;

  const db = await createSessionClient();
  const { data, error } = await db.rpc("admin_save_product", {
    p_product: {
      id: p.id ?? "",
      slug: p.slug,
      category_id: p.categoryId,
      brand: p.brand,
      name_en: p.nameEn,
      name_gu: p.nameGu,
      description_en: p.descriptionEn,
      description_gu: p.descriptionGu,
      is_featured: p.isFeatured,
      is_active: p.isActive,
    },
    p_variants: p.variants.map((v) => ({
      id: v.id ?? "",
      label: v.label,
      quantity: v.quantity,
      unit: v.unit,
      price: Math.round(v.price * 100) / 100,
      in_stock: v.inStock,
    })),
  });
  if (error) {
    const key = dbError(error, "saveProduct");
    return fail(key, key === "slugTaken" ? { slug: "slugTaken" } : undefined);
  }

  // Offers may link to this product.
  await refreshPublicSite(
    [TAGS.catalog, TAGS.offers],
    await productPaths(db, data),
  );
  return { ok: true, data: { id: data } };
}

/** Owner only. Removes the product's photos from storage, then the product. */
export async function deleteProduct(id: string): Promise<ActionResult> {
  const denied = await guard(true);
  if (denied) return fail(denied);
  if (!z.uuid().safeParse(id).success) return fail("error");

  const db = await createSessionClient();
  const paths = await productPaths(db, id);
  const { data: images } = await db
    .from("product_images")
    .select("storage_path")
    .eq("product_id", id);
  const { error } = await db.from("products").delete().eq("id", id);
  if (error) return fail(dbError(error, "deleteProduct"));
  if (images?.length) {
    await db.storage.from("products").remove(images.map((i) => i.storage_path));
  }
  await refreshPublicSite([TAGS.catalog], paths);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Product images (files are uploaded from the browser with the admin session)
// ---------------------------------------------------------------------------

const pathSchema = z
  .string()
  .regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpe?g|png)$/i);

export async function addProductImages(
  productId: string,
  paths: string[],
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return fail(denied);
  const ok =
    z.uuid().safeParse(productId).success &&
    paths.length > 0 &&
    paths.length <= 20 &&
    paths.every(
      (p) => pathSchema.safeParse(p).success && p.startsWith(`${productId}/`),
    );
  if (!ok) return fail("error");

  const db = await createSessionClient();
  const { data: last } = await db
    .from("product_images")
    .select("sort_order")
    .eq("product_id", productId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const start = (last?.sort_order ?? 0) + 1;
  const { error } = await db.from("product_images").insert(
    paths.map((storage_path, i) => ({
      product_id: productId,
      storage_path,
      sort_order: start + i,
    })),
  );
  if (error) return fail(dbError(error, "addProductImages"));
  await refreshPublicSite([TAGS.catalog], await productPaths(db, productId));
  return { ok: true };
}

export async function deleteProductImage(
  imageId: string,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return fail(denied);
  if (!z.uuid().safeParse(imageId).success) return fail("error");

  const db = await createSessionClient();
  const { data, error } = await db
    .from("product_images")
    .delete()
    .eq("id", imageId)
    .select("storage_path, product_id")
    .single();
  if (error) return fail(dbError(error, "deleteProductImage"));
  await db.storage.from("products").remove([data.storage_path]);
  await refreshPublicSite(
    [TAGS.catalog],
    await productPaths(db, data.product_id),
  );
  return { ok: true };
}

/** Save a new photo order (first = main photo). */
export async function reorderProductImages(
  productId: string,
  orderedIds: string[],
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return fail(denied);
  if (
    !z
      .array(z.uuid())
      .max(50)
      .safeParse([productId, ...orderedIds]).success
  )
    return fail("error");

  const db = await createSessionClient();
  const results = await Promise.all(
    orderedIds.map((id, i) =>
      db
        .from("product_images")
        .update({ sort_order: i + 1 })
        .eq("id", id)
        .eq("product_id", productId),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return fail(dbError(failed.error, "reorderProductImages"));
  await refreshPublicSite([TAGS.catalog], await productPaths(db, productId));
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

function categoryError(error: { code?: string; message: string }) {
  const key = dbError(error, "saveCategory");
  return fail(key, key === "slugTaken" ? { slug: "slugTaken" } : undefined);
}

export async function saveCategory(
  input: CategoryInput,
): Promise<ActionResult<{ id: string }>> {
  const denied = await guard();
  if (denied) return fail(denied);
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return fail("invalid", issuesToFields(parsed.error));
  const c = parsed.data;
  const row = {
    slug: c.slug,
    name_en: c.nameEn,
    name_gu: c.nameGu || null,
    icon: c.icon || null,
  };

  const db = await createSessionClient();
  if (c.id) {
    const { error } = await db.from("categories").update(row).eq("id", c.id);
    if (error) return categoryError(error);
    await refreshPublicSite([TAGS.catalog], CATEGORY_PATHS);
    return { ok: true, data: { id: c.id } };
  }
  const { data: last } = await db
    .from("categories")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await db
    .from("categories")
    .insert({ ...row, sort_order: (last?.sort_order ?? 0) + 1 })
    .select("id")
    .single();
  if (error) return categoryError(error);
  await refreshPublicSite([TAGS.catalog], CATEGORY_PATHS);
  return { ok: true, data: { id: data.id } };
}

export async function setCategoryActive(
  id: string,
  isActive: boolean,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return fail(denied);
  if (!z.uuid().safeParse(id).success) return fail("error");
  const db = await createSessionClient();
  const { error } = await db
    .from("categories")
    .update({ is_active: isActive })
    .eq("id", id);
  if (error) return fail(dbError(error, "setCategoryActive"));
  await refreshPublicSite([TAGS.catalog], CATEGORY_PATHS);
  return { ok: true };
}

/** Save the full category order (array of ids, first = top). */
export async function reorderCategories(
  orderedIds: string[],
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return fail(denied);
  if (!z.array(z.uuid()).min(1).max(200).safeParse(orderedIds).success)
    return fail("error");
  const db = await createSessionClient();
  const results = await Promise.all(
    orderedIds.map((id, i) =>
      db
        .from("categories")
        .update({ sort_order: i + 1 })
        .eq("id", id),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return fail(dbError(failed.error, "reorderCategories"));
  await refreshPublicSite([TAGS.catalog], CATEGORY_PATHS);
  return { ok: true };
}

/** Owner only; refused while the category still has products. */
export async function deleteCategory(id: string): Promise<ActionResult> {
  const denied = await guard(true);
  if (denied) return fail(denied);
  if (!z.uuid().safeParse(id).success) return fail("error");
  const db = await createSessionClient();
  const { error } = await db.from("categories").delete().eq("id", id);
  if (error) return fail(dbError(error, "deleteCategory"));
  await refreshPublicSite([TAGS.catalog], CATEGORY_PATHS);
  return { ok: true };
}
