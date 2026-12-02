/** Payment reminder date logic (pure; dates are YYYY-MM-DD in India time). */

export type ReminderUrgency = "overdue" | "today" | "soon" | "later" | "paid";

/** Today's date in Asia/Kolkata as YYYY-MM-DD. */
export function todayIST(now: Date = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). Negative = in the past. */
export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(
    +from.slice(0, 4),
    +from.slice(5, 7) - 1,
    +from.slice(8, 10),
  );
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/** The popup shows reminders that are overdue or due within this many days. */
export const DUE_SOON_DAYS = 3;

export function reminderUrgency(
  r: { dueDate: string; status: "pending" | "paid" },
  today: string,
): ReminderUrgency {
  if (r.status === "paid") return "paid";
  const days = daysBetween(today, r.dueDate);
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  if (days <= DUE_SOON_DAYS) return "soon";
  return "later";
}

/** Reminders for the login popup, most urgent first. */
export function remindersForPopup<
  T extends { dueDate: string; status: "pending" | "paid" },
>(reminders: T[], today: string): T[] {
  return reminders
    .filter((r) =>
      ["overdue", "today", "soon"].includes(reminderUrgency(r, today)),
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
