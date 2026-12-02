/**
 * Enquiry storage + rate limiting against the linked Supabase project.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";

import { rateKey, takeRateLimit } from "@/lib/server/rate-limit";
import type { Database } from "@/lib/supabase/database.types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const service: SupabaseClient<Database> = createClient<Database>(
  url,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  opts,
);
const anon: SupabaseClient<Database> = createClient<Database>(
  url,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  opts,
);

const RUN = `dbtest-${Date.now()}`;
const created: string[] = [];

afterAll(async () => {
  if (created.length)
    await service.from("enquiries").delete().in("id", created);
  await service
    .from("rate_limit_events")
    .delete()
    .like("key", `mobile:%`)
    .in("key", [rateKey("mobile", `${RUN}-a`), rateKey("mobile", `${RUN}-b`)]);
});

describe("create_enquiry", () => {
  it("saves an enquiry and its items atomically and returns a short ref", async () => {
    const { data: toor } = await service
      .from("product_variants")
      .select("id, label, price, product:products!inner(id, slug, name_en)")
      .eq("product.slug", "toor-dal")
      .eq("label", "1 kg")
      .single();
    expect(toor).not.toBeNull();

    const { data, error } = await service.rpc("create_enquiry", {
      p_enquiry: {
        type: "list",
        customer_name: RUN,
        mobile: "9876543210",
        message: "",
        consent: true,
        locale: "gu",
      },
      p_items: [
        {
          product_id: toor!.product.id,
          variant_id: toor!.id,
          product_name: toor!.product.name_en,
          variant_label: toor!.label,
          qty: 2,
          price: toor!.price,
        },
      ],
    });
    expect(error).toBeNull();
    const { id, ref } = data![0];
    created.push(id);
    expect(ref).toBeGreaterThan(0);

    const { data: items } = await service
      .from("enquiry_items")
      .select("qty, product_name_snapshot")
      .eq("enquiry_id", id);
    expect(items).toEqual([{ qty: 2, product_name_snapshot: "Toor Dal" }]);
  });

  it("rolls back everything when an item is invalid", async () => {
    const { error } = await service.rpc("create_enquiry", {
      p_enquiry: {
        type: "list",
        customer_name: `${RUN}-rollback`,
        mobile: "9876543210",
        consent: true,
        locale: "en",
      },
      p_items: [{ product_name: "x", qty: 0 }], // qty must be 1..999
    });
    expect(error).not.toBeNull();
    const { data } = await service
      .from("enquiries")
      .select("id")
      .eq("customer_name", `${RUN}-rollback`);
    expect(data).toHaveLength(0);
  });

  it("cannot be called by the public (anon) role", async () => {
    const { error } = await anon.rpc("create_enquiry", {
      p_enquiry: {
        type: "single",
        customer_name: RUN,
        mobile: "9876543210",
        consent: true,
      },
    });
    expect(error).not.toBeNull();
  });
});

describe("takeRateLimit", () => {
  it("allows up to the limit per key, then blocks", async () => {
    const key = rateKey("mobile", `${RUN}-a`);
    const results: boolean[] = [];
    for (let i = 0; i < 4; i++)
      results.push(await takeRateLimit(service, [key], 3));
    expect(results).toEqual([true, true, true, false]);
  });

  it("blocks when any of the keys is exhausted (IP + mobile)", async () => {
    const exhausted = rateKey("mobile", `${RUN}-a`);
    const fresh = rateKey("mobile", `${RUN}-b`);
    expect(await takeRateLimit(service, [fresh, exhausted], 3)).toBe(false);
    expect(await takeRateLimit(service, [fresh], 3)).toBe(true);
  });

  it("stores only hashed keys", () => {
    const key = rateKey("mobile", "9876543210");
    expect(key).toMatch(/^mobile:[0-9a-f]{64}$/);
    expect(key).not.toContain("9876543210");
  });
});
