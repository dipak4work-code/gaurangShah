import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { CategoryChips } from "@/components/catalog/category-chips";
import { ProductGridSkeleton } from "@/components/catalog/product-grid";
import { ProductListing } from "@/components/catalog/product-listing";
import { PageHeader } from "@/components/layout/page-header";
import { getCategories } from "@/lib/data/catalog";
import { seo } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tm] = await Promise.all([
    getTranslations("Catalog"),
    getTranslations("Metadata"),
  ]);
  return seo({
    path: "/products",
    title: t("allProducts"),
    description: tm("description"),
  });
}

export default async function ProductsPage({
  searchParams,
}: PageProps<"/[locale]/products">) {
  const [locale, t, categories] = await Promise.all([
    getLocale(),
    getTranslations("Catalog"),
    getCategories(),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-8">
      <PageHeader title={t("allProducts")} />
      <CategoryChips
        categories={categories}
        activeSlug={null}
        locale={locale}
      />
      <div className="pt-4">
        <Suspense fallback={<ProductGridSkeleton />}>
          <ProductListing
            searchParams={searchParams}
            categorySlug={null}
            basePath="/products"
          />
        </Suspense>
      </div>
    </div>
  );
}
