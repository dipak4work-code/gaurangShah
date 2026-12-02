import { getLocale, getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { filterAndSort, parseListingParams } from "@/lib/catalog/listing";
import { getAllProducts, getCategories } from "@/lib/data/catalog";

import { toCardProduct } from "./card-data";
import { ListingControls } from "./listing-controls";
import { ProductGrid } from "./product-grid";

/**
 * Filtered + sorted product grid. Reads searchParams, so render it inside
 * <Suspense>; the catalog itself comes from the cached read.
 */
export async function ProductListing({
  searchParams,
  categorySlug,
  basePath,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  categorySlug: string | null;
  basePath: string;
}) {
  const [params, locale, t, all, categories] = await Promise.all([
    searchParams,
    getLocale(),
    getTranslations("Catalog"),
    getAllProducts(),
    getCategories(),
  ]);
  const options = parseListingParams(params);
  const inCategory = categorySlug
    ? all.filter((p) => p.categorySlug === categorySlug)
    : all;
  const products = filterAndSort(inCategory, options, locale);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ListingControls options={options} />
        <p className="text-muted-foreground" role="status">
          {t("productCount", { count: products.length })}
        </p>
      </div>

      {products.length > 0 ? (
        <ProductGrid
          products={products.map((p) => toCardProduct(p, locale, categories))}
        />
      ) : (
        <div className="rounded-2xl bg-card p-8 text-center shadow-card">
          <p className="text-lg">
            {options.inStockOnly ? t("emptyInStock") : t("empty")}
          </p>
          {options.inStockOnly && (
            <Button asChild variant="outline" className="mt-4">
              <Link href={basePath}>{t("showAll")}</Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
