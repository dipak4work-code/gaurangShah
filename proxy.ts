import { createServerClient } from "@supabase/ssr";
import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";

import { routing } from "./i18n/routing";

const handleI18n = createMiddleware(routing);

const ADMIN_PATH = /^\/(gu|en)\/admin(?:\/|$)/;
// Admin pages reachable without a session.
const ADMIN_PUBLIC = /^\/(gu|en)\/admin\/(login|forgot-password)\/?$/;

export default async function proxy(request: NextRequest) {
  // Most phones in Gujarat send `Accept-Language: en-IN`, which would push
  // first-time visitors to English. Drop it so the order is:
  // saved NEXT_LOCALE cookie → default (gu).
  const headers = new Headers(request.headers);
  headers.delete("accept-language");
  const response = handleI18n(new NextRequest(request, { headers }));

  const { pathname, search } = request.nextUrl;
  const adminMatch = pathname.match(ADMIN_PATH);
  if (!adminMatch) return response;

  // --- Admin: refresh the Supabase session and gate on sign-in. -------------
  // The role check (admin_profiles) happens server-side in the admin layout.
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, cacheHeaders) => {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(cacheHeaders).forEach(([k, v]) =>
            response.headers.set(k, v),
          );
        },
      },
    },
  );
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const locale = adminMatch[1];
  const isPublic = ADMIN_PUBLIC.test(pathname);

  let redirectTo: URL | null = null;
  if (!signedIn && !isPublic) {
    redirectTo = new URL(`/${locale}/admin/login`, request.url);
    redirectTo.searchParams.set("next", `${pathname}${search}`);
  } else if (
    signedIn &&
    /\/admin\/login\/?$/.test(pathname) &&
    // ?error=not-admin: signed in but not in admin_profiles – show the message.
    !request.nextUrl.searchParams.has("error")
  ) {
    redirectTo = new URL(`/${locale}/admin`, request.url);
  }

  const out = redirectTo ? NextResponse.redirect(redirectTo) : response;
  if (redirectTo) {
    response.cookies.getAll().forEach((c) => out.cookies.set(c));
  }
  out.headers.set("Cache-Control", "private, no-store");
  out.headers.set("X-Robots-Tag", "noindex, nofollow");
  return out;
}

export const config = {
  // Skip API routes, Next internals, Vercel internals and any file with an extension.
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
