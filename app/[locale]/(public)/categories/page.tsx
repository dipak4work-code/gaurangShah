import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { CategoryGrid } from "@/components/catalog/category-grid";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";
import { Link } from "@/i18n/navigation";
import { getCategories } from "@/lib/data/catalog";
import { seo } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tc] = await Promise.all([
    getTranslations("Nav"),
    getTranslations("Catalog"),
  ]);
  return seo({
    path: "/categories",
    title: t("categories"),
    description: tc("categoryIntro"),
  });
}

export default async function CategoriesPage() {
  const [locale, t, tNav, categories] = await Promise.all([
    getLocale(),
    getTranslations("Catalog"),
    getTranslations("Nav"),
    getCategories(),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-8">
      <PageHeader title={tNav("categories")} intro={t("categoryIntro")} />
      <CategoryGrid categories={categories} locale={locale} />
      <div className="mt-6">
        <Button asChild variant="outline" size="lg">
          <Link href="/products">{t("allProducts")}</Link>
        </Button>
      </div>
    </div>
  );
}
