import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import type { Database } from "@/lib/supabase/database.types";
import { createSessionClient } from "@/lib/supabase/server";

export type AdminRole = Database["public"]["Enums"]["admin_role"];
export type AdminSession = {
  userId: string;
  email: string | null;
  displayName: string;
  role: AdminRole;
  /** Supabase login session id – changes on every sign-in. */
  sessionId: string;
};

/**
 * The signed-in admin for this request, or null. Verifies the JWT (getClaims)
 * and requires a row in admin_profiles – a valid Supabase login alone is not
 * enough. Cached per request.
 */
export const getAdmin = cache(async (): Promise<AdminSession | null> => {
  const supabase = await createSessionClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("admin_profiles")
    .select("display_name, role")
    .eq("user_id", userId)
    .maybeSingle();
  if (!profile) return null;

  return {
    userId,
    email: typeof data.claims.email === "string" ? data.claims.email : null,
    displayName: profile.display_name,
    role: profile.role,
    sessionId:
      typeof data.claims.session_id === "string"
        ? data.claims.session_id
        : userId,
  };
});

/** For admin pages: redirect to login when not an admin. */
export async function requireAdmin(locale: string): Promise<AdminSession> {
  const admin = await getAdmin();
  if (!admin) redirect(`/${locale}/admin/login?error=not-admin`);
  return admin;
}

/** For owner-only pages: staff are sent back to the dashboard. */
export async function requireOwner(locale: string): Promise<AdminSession> {
  const admin = await requireAdmin(locale);
  if (admin.role !== "owner") redirect(`/${locale}/admin?error=owner-only`);
  return admin;
}

/** For Server Actions: throws instead of redirecting. */
export async function assertAdmin(owner = false): Promise<AdminSession> {
  const admin = await getAdmin();
  if (!admin) throw new Error("Not signed in as an admin");
  if (owner && admin.role !== "owner") throw new Error("Owner only");
  return admin;
}
