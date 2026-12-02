import { authorizeRoute, xlsxResponse } from "@/lib/auth/route";
import { buildTemplateWorkbook } from "@/lib/admin/reminder-sheet";

/** Owner only: blank import template with instructions. */
export async function GET() {
  const { error } = await authorizeRoute(true);
  if (error) return error;
  return xlsxResponse(
    await buildTemplateWorkbook(),
    "payment-reminders-template.xlsx",
  );
}
