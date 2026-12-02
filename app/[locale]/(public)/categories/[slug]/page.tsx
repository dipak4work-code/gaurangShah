import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CategoryChips } from "@/components/catalog/category-chips";
import { ProductGridSkeleton } from "@/components/catalog/product-grid";
import { ProductListing } from "@/components/catalog/product-listing";
import { PageHeader } from "@/components/layout/page-header";
import { getCategories, getCategoryBySlug } from "@/lib/data/catalog";
import { pick } from "@/lib/i18n/localize";
import { seo } from "@/lib/seo";

type Props = PageProps<"/[locale]/categories/[slug]">;

export async function generateStaticParams() {
  return (await getCategories()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();
  const locale = await getLocale();
  return seo({
    path: `/categories/${slug}`,
    title: pick(locale, category.nameEn, category.nameGu),
  });
}

async function CategoryContent({ params, searchParams }: Props) {
  const { slug } = await params;
  const [locale, categories] = await Promise.all([
    getLocale(),
    getCategories(),
  ]);
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();

  return (
    <>
      <PageHeader title={pick(locale, category.nameEn, category.nameGu)} />
      <CategoryChips
        categories={categories}
        activeSlug={slug}
        locale={locale}
      />
      <div className="pt-4">
        <Suspense fallback={<ProductGridSkeleton />}>
          <ProductListing
            searchParams={searchParams}
            categorySlug={slug}
            basePath={`/categories/${slug}`}
          />
        </Suspense>
      </div>
    </>
  );
}

export default function CategoryPage(props: Props) {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-8">
      <Suspense fallback={<ProductGridSkeleton />}>
        <CategoryContent {...props} />
      </Suspense>
    </div>
  );
}
