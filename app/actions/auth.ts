"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { siteUrl } from "@/lib/format";
import { createSessionClient } from "@/lib/supabase/server";

export type AuthState = { error: string | null; done?: boolean };

const locale = z.enum(["gu", "en"]).catch("en");

/** Only allow redirects back into this locale's admin area. */
function safeNext(next: unknown, loc: string): string {
  return typeof next === "string" &&
    next.startsWith(`/${loc}/admin`) &&
    !next.startsWith("//")
    ? next
    : `/${loc}/admin`;
}

export async function signIn(
  _prev: AuthState,
  form: FormData,
): Promise<AuthState> {
  const loc = locale.parse(form.get("locale"));
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email) return { error: "emailRequired" };
  if (!password) return { error: "passwordRequired" };

  const supabase = await createSessionClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error || !data.user) return { error: "invalid" };

  const { data: profile } = await supabase
    .from("admin_profiles")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (!profile) {
    await supabase.auth.signOut();
    return { error: "notAdmin" };
  }
  redirect(safeNext(form.get("next"), loc));
}

export async function signOut(form: FormData): Promise<void> {
  const loc = locale.parse(form.get("locale"));
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect(`/${loc}/admin/login`);
}

export async function requestPasswordReset(
  _prev: AuthState,
  form: FormData,
): Promise<AuthState> {
  const loc = locale.parse(form.get("locale"));
  const email = String(form.get("email") ?? "").trim();
  if (!email) return { error: "emailRequired" };

  const supabase = await createSessionClient();
  // Always report success: never reveal which emails have accounts.
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: siteUrl(`/api/auth/callback?next=/${loc}/admin/reset-password`),
  });
  return { error: null, done: true };
}

export async function updatePassword(
  _prev: AuthState,
  form: FormData,
): Promise<AuthState> {
  const loc = locale.parse(form.get("locale"));
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (password.length < 10) return { error: "tooShort" };
  if (password !== confirm) return { error: "mismatch" };

  const supabase = await createSessionClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return { error: "expired" };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "expired" };
  redirect(`/${loc}/admin?password=changed`);
}
