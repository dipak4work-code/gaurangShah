import { NextResponse, type NextRequest } from "next/server";

import {
  type ImportErrorKey,
  MAX_IMPORT_BYTES,
  parseReminderWorkbook,
  reminderKey,
  SheetError,
  validateRow,
} from "@/lib/admin/reminder-sheet";
import { authorizeRoute } from "@/lib/auth/route";
import { getReminders } from "@/lib/data/admin-ops";

export type PreviewRow =
  | {
      row: number;
      state: "ok" | "duplicate";
      title: string;
      amount: number;
      dueDate: string;
      note: string;
      status: "pending" | "paid";
    }
  | { row: number; state: "error"; title: string; error: ImportErrorKey };

/**
 * Owner only. Step 1 of an Excel import: read and check the uploaded file and
 * report, row by row, what would be imported. Nothing is saved here – the
 * owner confirms in the UI, which calls the importReminders Server Action.
 */
export async function POST(request: NextRequest) {
  const { error } = await authorizeRoute(true);
  if (error) return error;

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "noFile" }, { status: 400 });
  }
  if (file.size > MAX_IMPORT_BYTES) {
    return NextResponse.json({ error: "tooBig" }, { status: 413 });
  }

  try {
    const raw = await parseReminderWorkbook(
      Buffer.from(await file.arrayBuffer()),
    );
    const existing = new Set((await getReminders()).map(reminderKey));
    const seen = new Set<string>();

    const rows: PreviewRow[] = raw.map((r) => {
      const check = validateRow(r);
      if (!check.ok)
        return {
          row: check.row,
          state: "error",
          title: check.title,
          error: check.error,
        };
      const key = reminderKey(check.value);
      // Already in the app, or repeated earlier in this same file.
      const duplicate = existing.has(key) || seen.has(key);
      seen.add(key);
      return {
        row: check.row,
        state: duplicate ? "duplicate" : "ok",
        ...check.value,
      };
    });
    return NextResponse.json({ rows });
  } catch (err) {
    if (err instanceof SheetError) {
      return NextResponse.json({ error: err.code }, { status: 422 });
    }
    console.error("[reminders import]", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
