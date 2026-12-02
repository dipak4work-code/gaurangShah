import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { createSessionClient } from "@/lib/supabase/server";

/**
 * Landing point for Supabase Auth email links (password reset).
 * Handles both the PKCE `?code=` flow (default email template) and the
 * `?token_hash=&type=` flow (custom template). Sets the session cookie, then
 * redirects to `next` (admin pages only).
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const nextParam = url.searchParams.get("next") ?? "/en/admin";
  const next = /^\/(gu|en)\/admin(\/|$)/.test(nextParam)
    ? nextParam
    : "/en/admin";
  const loc = next.split("/")[1];

  const supabase = await createSessionClient();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type }))
      .error;
  }

  const target = ok ? next : `/${loc}/admin/forgot-password?error=expired`;
  return NextResponse.redirect(new URL(target, request.url));
}
