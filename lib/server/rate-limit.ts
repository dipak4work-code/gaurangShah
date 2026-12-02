import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";

import type { Database } from "@/lib/supabase/database.types";

/** Enquiries allowed per IP and per mobile number in the window (default 5/hour). */
export function enquiryLimit(): number {
  const n = Number(process.env.ENQUIRY_RATE_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : 5;
}

/** One-way hash so raw IPs / mobile numbers never sit in the rate-limit table. */
export function rateKey(kind: "ip" | "mobile", value: string): string {
  const salt =
    process.env.RATE_LIMIT_SALT ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  return `${kind}:${createHash("sha256").update(`${salt}|${kind}|${value}`).digest("hex")}`;
}

/**
 * Fixed-window limiter backed by `rate_limit_events` (service role only).
 * Returns false when ANY key already reached the limit; otherwise records one
 * event per key and returns true. Old events are purged daily by pg_cron.
 */
export async function takeRateLimit(
  db: SupabaseClient<Database>,
  keys: string[],
  limit: number,
  windowSeconds = 3600,
): Promise<boolean> {
  const since = new Date(Date.now() - windowSeconds * 1000).toISOString();

  for (const key of keys) {
    const { count, error } = await db
      .from("rate_limit_events")
      .select("id", { count: "exact", head: true })
      .eq("key", key)
      .gte("created_at", since);
    if (error) throw new Error(`rate limit check: ${error.message}`);
    if ((count ?? 0) >= limit) return false;
  }

  const { error } = await db
    .from("rate_limit_events")
    .insert(keys.map((key) => ({ key })));
  if (error) throw new Error(`rate limit record: ${error.message}`);
  return true;
}
