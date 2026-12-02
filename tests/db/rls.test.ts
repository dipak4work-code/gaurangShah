/**
 * Proves the public (anon) role can only read what it should and can never write.
 * Runs against the linked Supabase project: `pnpm test:db`.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

type Db = SupabaseClient<Database>;
type TableName = keyof Database["public"]["Tables"];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const anon: Db = createClient<Database>(
  url,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  opts,
);
const service: Db = createClient<Database>(
  url,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  opts,
);

const RUN = `rlstest-${Date.now()}`;
const ids = {
  activeCategory: "",
  inactiveCategory: "",
  inactiveProduct: "",
  inactiveProductVariant: "",
  productInInactiveCategory: "",
  offers: [] as string[],
};

/** Throw on error; otherwise return the data (null only for writes without .select()). */
function ok<T>(res: {
  data: T;
  error: { message: string } | null;
}): NonNullable<T> {
  if (res.error) throw new Error(res.error.message);
  return res.data as NonNullable<T>;
}

const isoDate = (offsetDays: number) => {
  // Shop dates are Asia/Kolkata; ±2 days keeps us clear of the boundary.
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
};

beforeAll(async () => {
  ids.activeCategory = ok(
    await service
      .from("categories")
      .insert({
        slug: `${RUN}-active`,
        name_en: "RLS test active",
        is_active: true,
      })
      .select("id")
      .single(),
  ).id;
  ids.inactiveCategory = ok(
    await service
      .from("categories")
      .insert({
        slug: `${RUN}-hidden`,
        name_en: "RLS test hidden",
        is_active: false,
      })
      .select("id")
      .single(),
  ).id;

  ids.inactiveProduct = ok(
    await service
      .from("products")
      .insert({
        slug: `${RUN}-inactive-product`,
        name_en: "Inactive product",
        category_id: ids.activeCategory,
        is_active: false,
      })
      .select("id")
      .single(),
  ).id;
  ids.inactiveProductVariant = ok(
    await service
      .from("product_variants")
      .insert({
        product_id: ids.inactiveProduct,
        label: "1 kg",
        quantity: 1,
        unit: "kg",
        price: 10,
      })
      .select("id")
      .single(),
  ).id;
  ok(
    await service.from("product_images").insert({
      product_id: ids.inactiveProduct,
      storage_path: `${RUN}/x.webp`,
    }),
  );

  ids.productInInactiveCategory = ok(
    await service
      .from("products")
      .insert({
        slug: `${RUN}-product-in-hidden-category`,
        name_en: "Active product, hidden category",
        category_id: ids.inactiveCategory,
        is_active: true,
      })
      .select("id")
      .single(),
  ).id;

  ids.offers = ok(
    await service
      .from("offers")
      .insert([
        {
          title_en: `${RUN} current`,
          start_date: isoDate(-2),
          end_date: isoDate(2),
          is_active: true,
        },
        {
          title_en: `${RUN} expired`,
          start_date: isoDate(-10),
          end_date: isoDate(-2),
          is_active: true,
        },
        {
          title_en: `${RUN} future`,
          start_date: isoDate(2),
          end_date: isoDate(10),
          is_active: true,
        },
        {
          title_en: `${RUN} inactive`,
          start_date: isoDate(-2),
          end_date: isoDate(2),
          is_active: false,
        },
      ])
      .select("id"),
  ).map((o) => o.id);
});

afterAll(async () => {
  await service.from("offers").delete().like("title_en", `${RUN}%`);
  await service.from("products").delete().like("slug", `${RUN}%`);
  await service.from("categories").delete().like("slug", `${RUN}%`);
});

describe("anon can read the public catalog", () => {
  it("sees the seeded active categories, products and variants", async () => {
    const categories = ok(await anon.from("categories").select("slug"));
    expect(categories.map((c) => c.slug)).toEqual(
      expect.arrayContaining(["dal-pulses", "cattle-feed"]),
    );

    const toor = ok(
      await anon
        .from("products")
        .select(
          "slug, name_gu, product_variants (label, price, price_updated_at)",
        )
        .eq("slug", "toor-dal")
        .single(),
    );
    expect(toor.name_gu).toBe("તુવેર દાળ");
    expect(toor.product_variants.length).toBe(3);
  });

  it("reads shop settings but not the private notification email", async () => {
    const pub = ok(
      await anon
        .from("shop_settings")
        .select("shop_name_en, whatsapp_number, fssai_number"),
    );
    expect(pub).toHaveLength(1);

    const priv = await anon.from("shop_settings").select("notification_email");
    expect(priv.error).not.toBeNull();
  });
});

describe("anon cannot read hidden or private rows", () => {
  it("hides inactive products and their variants and images", async () => {
    expect(
      ok(
        await anon.from("products").select("id").eq("id", ids.inactiveProduct),
      ),
    ).toHaveLength(0);
    expect(
      ok(
        await anon
          .from("product_variants")
          .select("id")
          .eq("product_id", ids.inactiveProduct),
      ),
    ).toHaveLength(0);
    expect(
      ok(
        await anon
          .from("product_images")
          .select("id")
          .eq("product_id", ids.inactiveProduct),
      ),
    ).toHaveLength(0);
  });

  it("hides inactive categories and every product inside them", async () => {
    expect(
      ok(
        await anon
          .from("categories")
          .select("id")
          .eq("id", ids.inactiveCategory),
      ),
    ).toHaveLength(0);
    expect(
      ok(
        await anon
          .from("products")
          .select("id")
          .eq("id", ids.productInInactiveCategory),
      ),
    ).toHaveLength(0);
  });

  it("shows only active offers inside their date range", async () => {
    const visible = ok(
      await anon.from("offers").select("title_en").like("title_en", `${RUN}%`),
    );
    expect(visible.map((o) => o.title_en)).toEqual([`${RUN} current`]);
  });

  it.each([
    "enquiries",
    "enquiry_items",
    "payment_reminders",
    "admin_profiles",
  ] as const)("returns nothing from %s", async (table) => {
    const res = await anon.from(table).select("*");
    // Either a permission error or zero rows is acceptable – never data.
    expect(res.data ?? []).toHaveLength(0);
  });

  it("denies the server-only rate-limit table outright", async () => {
    const res = await anon.from("rate_limit_events").select("id");
    expect(res.error).not.toBeNull();
  });

  it("confirms the hidden rows really exist (service role sees them)", async () => {
    expect(
      ok(
        await service
          .from("products")
          .select("id")
          .eq("id", ids.inactiveProduct),
      ),
    ).toHaveLength(1);
    expect(
      ok(await service.from("payment_reminders").select("id")).length,
    ).toBeGreaterThan(0);
  });
});

describe("anon cannot write anything", () => {
  const attempts: [TableName, Record<string, unknown>][] = [
    ["categories", { slug: `${RUN}-anon`, name_en: "x" }],
    [
      "products",
      {
        slug: `${RUN}-anon`,
        name_en: "x",
        category_id: "00000000-0000-0000-0000-000000000000",
      },
    ],
    [
      "product_variants",
      {
        product_id: "00000000-0000-0000-0000-000000000000",
        label: "x",
        quantity: 1,
        unit: "kg",
        price: 1,
      },
    ],
    [
      "product_images",
      { product_id: "00000000-0000-0000-0000-000000000000", storage_path: "x" },
    ],
    [
      "enquiries",
      {
        type: "single",
        customer_name: "x",
        mobile: "9876543210",
        consent: true,
      },
    ],
    [
      "enquiry_items",
      {
        enquiry_id: "00000000-0000-0000-0000-000000000000",
        product_name_snapshot: "x",
      },
    ],
    [
      "offers",
      { title_en: `${RUN} anon`, start_date: isoDate(0), end_date: isoDate(1) },
    ],
    ["payment_reminders", { title: "x", amount: 1, due_date: isoDate(0) }],
    ["shop_settings", { shop_name_en: "x" }],
    [
      "admin_profiles",
      { user_id: "00000000-0000-0000-0000-000000000000", display_name: "x" },
    ],
    ["rate_limit_events", { key: "x" }],
  ];

  it.each(attempts)("INSERT into %s is rejected", async (table, row) => {
    // Rows are deliberately loosely typed; the database must reject them all.
    const res = await anon.from(table).insert(row as never);
    // 42501 = insufficient_privilege: rejected for permissions, not for bad data.
    expect(res.error?.code).toBe("42501");
  });

  it("UPDATE and DELETE are rejected and change nothing", async () => {
    const upd = await anon
      .from("categories")
      .update({ name_en: "hacked" })
      .eq("slug", "dal-pulses");
    expect(upd.error?.code).toBe("42501");
    const del = await anon.from("products").delete().eq("slug", "toor-dal");
    expect(del.error?.code).toBe("42501");

    const cat = ok(
      await service
        .from("categories")
        .select("name_en")
        .eq("slug", "dal-pulses")
        .single(),
    );
    expect(cat.name_en).toBe("Dal & Pulses");
    expect(
      ok(await service.from("products").select("id").eq("slug", "toor-dal")),
    ).toHaveLength(1);
  });

  it("cannot upload to the product or offer image buckets", async () => {
    for (const bucket of ["products", "offers"]) {
      const res = await anon.storage
        .from(bucket)
        .upload(`${RUN}.webp`, new Blob(["x"], { type: "image/webp" }));
      expect(res.error).not.toBeNull();
    }
  });
});

describe("database rules", () => {
  it("moves price_updated_at only when the price changes", async () => {
    const before = ok(
      await service
        .from("product_variants")
        .select("price, price_updated_at")
        .eq("id", ids.inactiveProductVariant)
        .single(),
    );
    await new Promise((r) => setTimeout(r, 1100));

    const stockOnly = ok(
      await service
        .from("product_variants")
        .update({ in_stock: false })
        .eq("id", ids.inactiveProductVariant)
        .select("price_updated_at")
        .single(),
    );
    expect(stockOnly.price_updated_at).toBe(before.price_updated_at);

    const priced = ok(
      await service
        .from("product_variants")
        .update({ price: Number(before.price) + 5 })
        .eq("id", ids.inactiveProductVariant)
        .select("price_updated_at")
        .single(),
    );
    expect(new Date(priced.price_updated_at).getTime()).toBeGreaterThan(
      new Date(before.price_updated_at).getTime(),
    );
  });

  it("rejects enquiries without consent or with an invalid mobile", async () => {
    const noConsent = await service.from("enquiries").insert({
      type: "single",
      customer_name: "Test",
      mobile: "9876543210",
      consent: false,
    });
    expect(noConsent.error).not.toBeNull();

    const badMobile = await service.from("enquiries").insert({
      type: "single",
      customer_name: "Test",
      mobile: "12345",
      consent: true,
    });
    expect(badMobile.error).not.toBeNull();
  });
});
