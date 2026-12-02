import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { ReminderManager } from "@/components/admin/reminder-manager";
import { todayIST } from "@/lib/admin/reminders";
import { requireOwner } from "@/lib/auth/admin";
import { getReminders } from "@/lib/data/admin-ops";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.reminders");
  return { title: t("title") };
}

/** Owner only. */
export default async function RemindersPage() {
  await requireOwner(await getLocale());
  const [t, reminders] = await Promise.all([
    getTranslations("Admin.reminders"),
    getReminders(),
  ]);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
      </div>
      <ReminderManager reminders={reminders} today={todayIST()} />
    </div>
  );
}
