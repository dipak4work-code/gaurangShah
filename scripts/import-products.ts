/**
 * Re-import the product list CSV into Supabase (upsert by product slug).
 * Use it to load the client's final prices and pack sizes without editing SQL.
 *
 *   pnpm import:products                         # docs/product_catalog.csv
 *   pnpm import:products path/to/file.csv --dry-run
 *   pnpm import:products --prune                 # also delete variants not in the CSV
 *
 * Rules
 *  - Categories: matched by slug (from category_en); names updated, new ones added.
 *  - Products: matched by slug (from product_name_en); names, brand and category
 *    updated from the CSV. Featured/active flags and descriptions are left alone.
 *  - Variants: matched by label within the product. quantity/unit/order/stock are
 *    updated; the price is updated only when the CSV has one (price_inr column,
 *    e.g. "90 | 170" aligned with suggested_variants). New variants need a price:
 *    from the CSV, else the placeholder table (reported as PLACEHOLDER).
 *  - Products missing from the CSV are never touched.
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (.env.local).
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { parseCatalogCsv } from "../lib/catalog/csv";
import type { Database } from "../lib/supabase/database.types";
import { CATEGORY_ICONS, PLACEHOLDER_PRICES } from "./lib/seed-defaults";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const prune = args.includes("--prune");
const csvArg = args.find((a) => !a.startsWith("--"));
const csvPath = resolve(
  import.meta.dirname,
  "..",
  csvArg ?? "docs/product_catalog.csv",
);

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error(
    "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (.env.local).",
  );
  process.exit(1);
}
const db = createClient<Database>(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Throw on error; otherwise return the data (null only for writes without .select()). */
function check<T>(
  res: { data: T; error: { message: string } | null },
  what: string,
): NonNullable<T> {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as NonNullable<T>;
}

const stats = {
  categoriesAdded: 0,
  categoriesUpdated: 0,
  productsAdded: 0,
  productsUpdated: 0,
  variantsAdded: 0,
  variantsUpdated: 0,
  pricesChanged: 0,
  variantsPruned: 0,
};
const placeholderUsed: string[] = [];
const log = (msg: string) => console.log(`${dryRun ? "[dry-run] " : ""}${msg}`);

async function main() {
  const catalog = parseCatalogCsv(readFileSync(csvPath, "utf8"));
  log(
    `Read ${catalog.products.length} products in ${catalog.categories.length} categories from ${csvPath}`,
  );

  // --- Categories ------------------------------------------------------------
  const existingCats = check(
    await db.from("categories").select("id, slug"),
    "load categories",
  );
  const catId = new Map(existingCats.map((c) => [c.slug, c.id]));

  for (const c of catalog.categories) {
    const row = { name_en: c.nameEn, name_gu: c.nameGu };
    if (catId.has(c.slug)) {
      stats.categoriesUpdated++;
      if (!dryRun) {
        check(
          await db.from("categories").update(row).eq("slug", c.slug),
          `update category ${c.slug}`,
        );
      }
    } else {
      stats.categoriesAdded++;
      log(`+ category ${c.slug}`);
      if (!dryRun) {
        const created = check(
          await db
            .from("categories")
            .insert({
              ...row,
              slug: c.slug,
              sort_order: c.sortOrder,
              icon: CATEGORY_ICONS[c.slug] ?? null,
            })
            .select("id")
            .single(),
          `insert category ${c.slug}`,
        );
        catId.set(c.slug, created.id);
      } else {
        catId.set(c.slug, `dry-run:${c.slug}`);
      }
    }
  }

  // --- Products + variants -----------------------------------------------------
  const existingProducts = check(
    await db
      .from("products")
      .select("id, slug, product_variants (id, label, price)"),
    "load products",
  );
  const productBySlug = new Map(existingProducts.map((p) => [p.slug, p]));

  for (const p of catalog.products) {
    const categoryId = catId.get(p.categorySlug)!;
    const fields = {
      name_en: p.nameEn,
      name_gu: p.nameGu,
      brand: p.brand,
      category_id: categoryId,
    };
    let productId: string;
    const existing = productBySlug.get(p.slug);

    if (existing) {
      productId = existing.id;
      stats.productsUpdated++;
      if (!dryRun) {
        check(
          await db.from("products").update(fields).eq("id", productId),
          `update product ${p.slug}`,
        );
      }
    } else {
      stats.productsAdded++;
      log(`+ product ${p.slug}`);
      if (dryRun) {
        productId = `dry-run:${p.slug}`;
      } else {
        productId = check(
          await db
            .from("products")
            .insert({ ...fields, slug: p.slug })
            .select("id")
            .single(),
          `insert product ${p.slug}`,
        ).id;
      }
    }

    const existingVariants = new Map(
      (existing?.product_variants ?? []).map((v) => [v.label, v]),
    );

    for (const [i, v] of p.variants.entries()) {
      const base = {
        quantity: v.quantity,
        unit: v.unit,
        sort_order: v.sortOrder,
        in_stock: p.inStock,
      };
      const current = existingVariants.get(v.label);

      if (current) {
        stats.variantsUpdated++;
        const update = v.price === null ? base : { ...base, price: v.price };
        if (v.price !== null && Number(current.price) !== v.price) {
          stats.pricesChanged++;
          log(`  ₹ ${p.slug} ${v.label}: ${current.price} → ${v.price}`);
        }
        if (!dryRun) {
          check(
            await db
              .from("product_variants")
              .update(update)
              .eq("id", current.id),
            `update variant ${p.slug} ${v.label}`,
          );
        }
      } else {
        const price = v.price ?? PLACEHOLDER_PRICES[p.slug]?.[i];
        if (price === undefined) {
          throw new Error(
            `New variant "${p.slug} ${v.label}" has no price in the CSV (price_inr).`,
          );
        }
        if (v.price === null) placeholderUsed.push(`${p.slug} ${v.label}`);
        stats.variantsAdded++;
        log(
          `  + variant ${p.slug} ${v.label} @ ₹${price}${v.price === null ? " (PLACEHOLDER)" : ""}`,
        );
        if (!dryRun) {
          check(
            await db.from("product_variants").insert({
              ...base,
              product_id: productId,
              label: v.label,
              price,
            }),
            `insert variant ${p.slug} ${v.label}`,
          );
        }
      }
    }

    if (prune && existing) {
      const keep = new Set(p.variants.map((v) => v.label));
      const stale = existing.product_variants.filter((v) => !keep.has(v.label));
      for (const s of stale) {
        stats.variantsPruned++;
        log(`  - variant ${p.slug} ${s.label}`);
        if (!dryRun) {
          check(
            await db.from("product_variants").delete().eq("id", s.id),
            `delete variant ${p.slug} ${s.label}`,
          );
        }
      }
    }
  }

  log(`Done: ${JSON.stringify(stats)}`);
  if (placeholderUsed.length) {
    log(
      `PLACEHOLDER prices used for ${placeholderUsed.length} new variant(s) – replace with client prices.`,
    );
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
