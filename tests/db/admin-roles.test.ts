/**
 * Owner / staff / non-admin permissions, tested with real signed-in sessions.
 * Creates throw-away auth users and deletes them afterwards.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

type Db = SupabaseClient<Database>;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const service: Db = createClient<Database>(
  url,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  opts,
);

const RUN = `roles-${Date.now()}`;
const PASSWORD = `Test-${crypto.randomUUID()}`;
const userIds: string[] = [];
const sessions: Record<"owner" | "staff" | "plain", Db> = {} as never;
let categoryId = "";
let productId = "";
let variantId = "";

async function makeUser(kind: "owner" | "staff" | "plain"): Promise<Db> {
  const email = `${RUN}-${kind}@example.com`;
  const { data, error } = await service.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (error) throw error;
  userIds.push(data.user.id);
  if (kind !== "plain") {
    const { error: pErr } = await service.from("admin_profiles").insert({
      user_id: data.user.id,
      display_name: `Test ${kind}`,
      role: kind,
    });
    if (pErr) throw pErr;
  }
  const client = createClient<Database>(url, anonKey, opts);
  const { error: sErr } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD,
  });
  if (sErr) throw sErr;
  return client;
}

beforeAll(async () => {
  sessions.owner = await makeUser("owner");
  sessions.staff = await makeUser("staff");
  sessions.plain = await makeUser("plain");

  const cat = await service
    .from("categories")
    .insert({ slug: `${RUN}-cat`, name_en: "Roles test" })
    .select("id")
    .single();
  categoryId = cat.data!.id;
  const prod = await service
    .from("products")
    .insert({
      slug: `${RUN}-p`,
      name_en: "Roles product",
      category_id: categoryId,
    })
    .select("id")
    .single();
  productId = prod.data!.id;
  const v = await service
    .from("product_variants")
    .insert({
      product_id: productId,
      label: "1 kg",
      quantity: 1,
      unit: "kg",
      price: 10,
    })
    .select("id")
    .single();
  variantId = v.data!.id;
});

afterAll(async () => {
  await service.from("products").delete().like("slug", `${RUN}%`);
  await service.from("categories").delete().like("slug", `${RUN}%`);
  for (const id of userIds) await service.auth.admin.deleteUser(id);
});

describe("staff", () => {
  it("can change prices and stock", async () => {
    const { data, error } = await sessions.staff
      .from("product_variants")
      .update({ price: 12, in_stock: false })
      .eq("id", variantId)
      .select("price, in_stock");
    expect(error).toBeNull();
    expect(data).toEqual([{ price: 12, in_stock: false }]);
  });

  it("can save a product with its sizes atomically", async () => {
    const { data, error } = await sessions.staff.rpc("admin_save_product", {
      p_product: {
        id: productId,
        slug: `${RUN}-p`,
        category_id: categoryId,
        name_en: "Roles product v2",
        is_active: true,
      },
      p_variants: [
        {
          id: variantId,
          label: "1 kg",
          quantity: 1,
          unit: "kg",
          price: 15,
          in_stock: true,
        },
        { label: "5 kg", quantity: 5, unit: "kg", price: 70, in_stock: true },
      ],
    });
    expect(error).toBeNull();
    expect(data).toBe(productId);
    const { data: vs } = await service
      .from("product_variants")
      .select("label, price, sort_order")
      .eq("product_id", productId)
      .order("sort_order");
    expect(vs).toEqual([
      { label: "1 kg", price: 15, sort_order: 1 },
      { label: "5 kg", price: 70, sort_order: 2 },
    ]);
  });

  it("cannot delete products or categories", async () => {
    await sessions.staff.from("products").delete().eq("id", productId);
    await sessions.staff.from("categories").delete().eq("id", categoryId);
    const { data } = await service
      .from("products")
      .select("id")
      .eq("id", productId);
    expect(data).toHaveLength(1);
  });

  it("cannot see payment reminders or change shop settings", async () => {
    const { data: reminders } = await sessions.staff
      .from("payment_reminders")
      .select("id");
    expect(reminders ?? []).toHaveLength(0);
    const { data: updated } = await sessions.staff
      .from("shop_settings")
      .update({ whatsapp_number: "911111111111" })
      .eq("singleton", true)
      .select("id");
    expect(updated ?? []).toHaveLength(0);
  });

  it("can read enquiries and see hidden products", async () => {
    const { error } = await sessions.staff
      .from("enquiries")
      .select("id")
      .limit(1);
    expect(error).toBeNull();
    await service
      .from("products")
      .update({ is_active: false })
      .eq("id", productId);
    const { data } = await sessions.staff
      .from("products")
      .select("id")
      .eq("id", productId);
    expect(data).toHaveLength(1);
  });

  it("can upload product photos", async () => {
    const path = `${productId}/${crypto.randomUUID()}.webp`;
    const { error } = await sessions.staff.storage
      .from("products")
      .upload(path, new Blob(["x"], { type: "image/webp" }), {
        contentType: "image/webp",
      });
    expect(error).toBeNull();
    await service.storage.from("products").remove([path]);
  });
});

describe("owner", () => {
  it("can see payment reminders", async () => {
    const { data } = await sessions.owner
      .from("payment_reminders")
      .select("id");
    expect((data ?? []).length).toBeGreaterThan(0);
  });

  it("can update shop settings", async () => {
    const { data: current } = await service
      .from("shop_settings")
      .select("phone")
      .single();
    const { data } = await sessions.owner
      .from("shop_settings")
      .update({ phone: current!.phone })
      .eq("singleton", true)
      .select("id");
    expect(data).toHaveLength(1);
  });

  it("can delete a product", async () => {
    const { data, error } = await sessions.owner
      .from("products")
      .delete()
      .eq("id", productId)
      .select("id");
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
  });
});

describe("signed-in user without an admin profile", () => {
  it("is treated like the public: no enquiries, no writes, no RPC, no uploads", async () => {
    const { data: enquiries } = await sessions.plain
      .from("enquiries")
      .select("id");
    expect(enquiries ?? []).toHaveLength(0);

    const { data: upd } = await sessions.plain
      .from("categories")
      .update({ name_en: "hacked" })
      .eq("slug", "dal-pulses")
      .select("id");
    expect(upd ?? []).toHaveLength(0);

    const rpc = await sessions.plain.rpc("admin_save_product", {
      p_product: { slug: `${RUN}-x`, category_id: categoryId, name_en: "x" },
      p_variants: [],
    });
    expect(rpc.error).not.toBeNull();

    const up = await sessions.plain.storage
      .from("products")
      .upload(`${RUN}/x.webp`, new Blob(["x"], { type: "image/webp" }));
    expect(up.error).not.toBeNull();
  });
});
