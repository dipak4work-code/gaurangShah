import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { toCardProduct } from "@/components/catalog/card-data";
import { CategoryGrid } from "@/components/catalog/category-grid";
import {
  ProductGrid,
  ProductGridSkeleton,
} from "@/components/catalog/product-grid";
import { SearchForm } from "@/components/catalog/search-form";
import { PageHeader } from "@/components/layout/page-header";
import { getCategories, searchProducts } from "@/lib/data/catalog";
import { seo } from "@/lib/seo";

type Props = PageProps<"/[locale]/search">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Search");
  // Result pages are thin/duplicate content for search engines.
  return seo({ path: "/search", title: t("title"), noindex: true });
}

async function SearchResults({ searchParams }: Pick<Props, "searchParams">) {
  const params = await searchParams;
  const q = (Array.isArray(params.q) ? params.q[0] : params.q)?.trim() ?? "";
  const [locale, t, categories] = await Promise.all([
    getLocale(),
    getTranslations("Search"),
    getCategories(),
  ]);

  if (!q) {
    return (
      <>
        <SearchForm autoFocus />
        <p className="mt-4 text-muted-foreground">{t("prompt")}</p>
        <div className="mt-6">
          <CategoryGrid categories={categories} locale={locale} />
        </div>
      </>
    );
  }

  const results = await searchProducts(q);
  return (
    <>
      <SearchForm defaultValue={q} />
      <p role="status" className="mt-4 mb-4 font-medium">
        {t("results", { count: results.length, q })}
      </p>
      {results.length > 0 ? (
        <ProductGrid
          products={results.map((p) => toCardProduct(p, locale, categories))}
        />
      ) : (
        <div className="space-y-4">
          <p className="text-muted-foreground">{t("noResultsHint")}</p>
          <CategoryGrid categories={categories} locale={locale} />
        </div>
      )}
    </>
  );
}

export default async function SearchPage({ searchParams }: Props) {
  const t = await getTranslations("Search");
  return (
    <div className="mx-auto max-w-6xl px-4 pb-8">
      <PageHeader title={t("title")} />
      <Suspense fallback={<ProductGridSkeleton count={4} />}>
        <SearchResults searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
