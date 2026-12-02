import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import {
  CustomerDataDeletion,
  SettingsForm,
} from "@/components/admin/settings-form";
import { requireOwner } from "@/lib/auth/admin";
import { getAdminSettings } from "@/lib/data/admin-ops";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.settings");
  return { title: t("title") };
}

/** Owner only. */
export default async function SettingsPage() {
  await requireOwner(await getLocale());
  const [t, settings] = await Promise.all([
    getTranslations("Admin.settings"),
    getAdminSettings(),
  ]);
  if (!settings) notFound();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <SettingsForm settings={settings} />
      <CustomerDataDeletion />
    </div>
  );
}
