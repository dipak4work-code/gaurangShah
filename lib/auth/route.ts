import "server-only";

import { NextResponse } from "next/server";

import { type AdminSession, getAdmin } from "./admin";

/**
 * For Route Handlers (the proxy does not cover /api): the signed-in admin, or a
 * ready-made 401/403 response. Owner-only when `owner` is true.
 */
export async function authorizeRoute(
  owner = false,
): Promise<
  { admin: AdminSession; error: null } | { admin: null; error: NextResponse }
> {
  const admin = await getAdmin();
  if (!admin) {
    return {
      admin: null,
      error: NextResponse.json({ error: "unauthorized" }, { status: 401 }),
    };
  }
  if (owner && admin.role !== "owner") {
    return {
      admin: null,
      error: NextResponse.json({ error: "ownerOnly" }, { status: 403 }),
    };
  }
  return { admin, error: null };
}

export const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Download response for a generated .xlsx file. */
export function xlsxResponse(buffer: Buffer, filename: string): NextResponse {
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": XLSX_TYPE,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
