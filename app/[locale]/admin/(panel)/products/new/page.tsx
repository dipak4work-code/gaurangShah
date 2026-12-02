import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { ProductEditor } from "@/components/admin/product-editor";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { getAdminCategories } from "@/lib/data/admin";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.products");
  return { title: t("new") };
}

export default async function NewProductPage() {
  const admin = await requireAdmin(await getLocale());
  const [t, tc, categories] = await Promise.all([
    getTranslations("Admin.products"),
    getTranslations("Admin.common"),
    getAdminCategories(),
  ]);
  return (
    <div className="space-y-4">
      <Link
        href="/admin/products"
        className="inline-flex min-h-11 items-center text-brand underline-offset-4 hover:underline"
      >
        ← {tc("back")}
      </Link>
      <h1 className="text-2xl font-bold">{t("new")}</h1>
      <ProductEditor
        product={null}
        categories={categories}
        isOwner={admin.role === "owner"}
      />
      <p className="rounded-2xl bg-card p-4 text-muted-foreground shadow-card">
        {t("imagesAfterSave")}
      </p>
    </div>
  );
}
