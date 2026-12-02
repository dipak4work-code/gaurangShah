import { authorizeRoute, xlsxResponse } from "@/lib/auth/route";
import { todayIST } from "@/lib/admin/reminders";
import { buildRemindersWorkbook } from "@/lib/admin/reminder-sheet";
import { getReminders } from "@/lib/data/admin-ops";

/** Owner only: all payment reminders as an Excel file (re-importable). */
export async function GET() {
  const { error } = await authorizeRoute(true);
  if (error) return error;

  const reminders = await getReminders();
  const buffer = await buildRemindersWorkbook(reminders);
  return xlsxResponse(buffer, `payment-reminders-${todayIST()}.xlsx`);
}
