import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { CategoryManager } from "@/components/admin/category-manager";
import { requireAdmin } from "@/lib/auth/admin";
import { getAdminCategories } from "@/lib/data/admin";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.categories");
  return { title: t("title") };
}

export default async function AdminCategoriesPage() {
  const admin = await requireAdmin(await getLocale());
  const [t, categories] = await Promise.all([
    getTranslations("Admin.categories"),
    getAdminCategories(),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <CategoryManager
        categories={categories}
        isOwner={admin.role === "owner"}
      />
    </div>
  );
}
