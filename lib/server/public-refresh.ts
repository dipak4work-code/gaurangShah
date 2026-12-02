import "server-only";

import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import type { z } from "zod";

import { siteUrl } from "@/lib/format";

/** Result shape shared by all admin Server Actions. */
export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { data: T }))
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const fail = (error: string, fieldErrors?: Record<string, string>) =>
  ({ ok: false, error, fieldErrors }) as const;

export function issuesToFields(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

/** Postgres error → message key. */
export function dbError(
  error: { code?: string; message: string },
  context: string,
): string {
  if (error.code === "23505")
    return error.message.includes("label") ? "duplicateLabel" : "slugTaken";
  if (error.code === "23503") return "notEmpty";
  if (error.code === "42501") return "ownerOnly";
  console.error(`[admin] ${context}:`, error.message);
  return "error";
}

/**
 * Make admin changes visible on the public site within seconds.
 * 1. updateTag() expires the cached data immediately.
 * 2. Prerendered pages are served stale ONCE while they regenerate (Next's
 *    stale-while-revalidate), so after the response we request the affected
 *    pages ourselves – by the time the owner or a customer opens them, the
 *    fresh version is ready.
 * `paths` = public paths (without locale) that show the change; each is warmed
 * in both languages. Must be called from a Server Action (updateTag requirement).
 */
export async function refreshPublicSite(tags: string[], paths: string[] = []) {
  for (const tag of tags) updateTag(tag);

  // Warm the same server that handled this request (also right for preview
  // deployments); fall back to NEXT_PUBLIC_SITE_URL.
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto =
    h.get("x-forwarded-proto") ??
    (host?.startsWith("localhost") ? "http" : "https");
  const origin = host ? `${proto}://${host}` : siteUrl("").replace(/\/$/, "");

  const urls = [...new Set(paths)].flatMap((p) =>
    ["gu", "en"].map((loc) => `${origin}/${loc}${p === "/" ? "" : p}`),
  );
  // One at a time: keeps the server responsive for the admin's next action.
  after(async () => {
    for (const url of urls) {
      await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      }).catch(() => {});
    }
  });
}
