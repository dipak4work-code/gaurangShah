import { InfoIcon, Share2Icon } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { ProductGallery } from "@/components/catalog/product-gallery";
import { PurchasePanel } from "@/components/catalog/purchase-panel";
import { StockBadge } from "@/components/catalog/stock-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getAllProducts,
  getCategories,
  getProductBySlug,
} from "@/lib/data/catalog";
import { getShopSettings } from "@/lib/data/shop-settings";
import { formatDate, formatPrice, siteUrl } from "@/lib/format";
import { pick, pickOptional } from "@/lib/i18n/localize";
import { buildWaShareLink } from "@/lib/whatsapp";
import { seo, siteBase } from "@/lib/seo";
import { JsonLd } from "@/components/seo/json-ld";
import { productJsonLd } from "@/lib/structured-data";

type Props = PageProps<"/[locale]/products/[slug]">;

export async function generateStaticParams() {
  return (await getAllProducts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const locale = await getLocale();
  const t = await getTranslations("Catalog");
  const name = pick(locale, product.nameEn, product.nameGu);
  const sizes = product.variants.map((v) => v.label).join(", ");
  return seo({
    path: `/products/${product.slug}`,
    title: name,
    description:
      pickOptional(locale, product.descriptionEn, product.descriptionGu) ??
      `${name}${product.brand ? ` (${product.brand})` : ""} – ${sizes}. ${t("priceNotice")}`,
    image: product.images[0] ?? null,
  });
}

async function ProductDetails({ params }: Props) {
  const { slug } = await params;
  const [locale, t, tNav, product, categories, shop] = await Promise.all([
    getLocale(),
    getTranslations("Catalog"),
    getTranslations("Nav"),
    getProductBySlug(slug),
    getCategories(),
    getShopSettings(),
  ]);
  if (!product) notFound();

  const category = categories.find((c) => c.id === product.categoryId);
  const name = pick(locale, product.nameEn, product.nameGu);
  const description = pickOptional(
    locale,
    product.descriptionEn,
    product.descriptionGu,
  );
  const lastPriceChange = product.variants
    .map((v) => v.priceUpdatedAt)
    .sort()
    .at(-1);
  const shareLink = buildWaShareLink(
    t("shareMessage", {
      name,
      shopName: shop.shopName[locale as "gu" | "en"],
      url: siteUrl(`/${locale}/products/${product.slug}`),
    }),
  );

  return (
    <>
      <JsonLd
        data={productJsonLd(
          product,
          locale,
          siteUrl(`/${locale}/products/${product.slug}`),
          category ? pick(locale, category.nameEn, category.nameGu) : null,
          `${siteBase()}/${locale}`,
        )}
      />
      <Breadcrumbs
        items={[
          { label: tNav("home"), href: "/" },
          ...(category
            ? [
                {
                  label: pick(locale, category.nameEn, category.nameGu),
                  href: `/categories/${category.slug}`,
                },
              ]
            : []),
          { label: name },
        ]}
      />

      <div className="mt-2 grid gap-6 md:grid-cols-2 md:gap-10">
        <ProductGallery
          images={product.images}
          name={name}
          icon={category?.icon ?? null}
        />

        <div className="space-y-5">
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">{name}</h1>
            {locale === "gu" && product.nameGu && (
              <p lang="en" className="mt-1 text-muted-foreground">
                {product.nameEn}
              </p>
            )}
            {product.brand && (
              <p className="mt-1 text-muted-foreground">
                {t("brand")}:{" "}
                <span className="font-medium text-foreground">
                  {product.brand}
                </span>
              </p>
            )}
          </div>

          <section
            aria-labelledby="sizes-heading"
            className="rounded-2xl bg-card p-4 shadow-card"
          >
            <h2 id="sizes-heading" className="mb-2 text-lg font-semibold">
              {t("sizesAndPrices")}
            </h2>
            <table className="w-full text-left">
              <thead className="sr-only">
                <tr>
                  <th scope="col">{t("size")}</th>
                  <th scope="col">{t("price")}</th>
                  <th scope="col">{t("stock")}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {product.variants.map((v) => (
                  <tr
                    key={v.id}
                    className={v.inStock ? "" : "text-muted-foreground"}
                  >
                    <th scope="row" className="py-3 pr-2 font-semibold">
                      {v.label}
                    </th>
                    <td className="py-3 pr-2 text-xl font-bold text-foreground">
                      {formatPrice(v.price, locale)}
                    </td>
                    <td className="py-3 text-right">
                      <StockBadge inStock={v.inStock} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lastPriceChange && (
              <p className="mt-3 text-sm text-muted-foreground">
                {t("priceAsOn", { date: formatDate(lastPriceChange, locale) })}
              </p>
            )}
          </section>

          <p className="flex gap-2 rounded-xl bg-saffron/15 p-3 text-sm">
            <InfoIcon aria-hidden className="mt-0.5 size-5 shrink-0" />
            {t("priceNotice")}
          </p>

          <PurchasePanel
            product={{
              id: product.id,
              slug: product.slug,
              nameEn: product.nameEn,
              nameGu: product.nameGu,
              name,
            }}
            variants={product.variants.map(({ id, label, price, inStock }) => ({
              id,
              label,
              price,
              inStock,
            }))}
          />
          <Button
            asChild
            variant="outline"
            size="lg"
            className="w-full sm:w-auto"
          >
            <a href={shareLink} target="_blank" rel="noopener noreferrer">
              <Share2Icon aria-hidden data-icon="inline-start" />
              {t("shareOnWhatsApp")}
            </a>
          </Button>

          {description && (
            <section aria-labelledby="about-heading" className="space-y-2">
              <h2 id="about-heading" className="text-lg font-semibold">
                {t("aboutProduct")}
              </h2>
              <p className="whitespace-pre-line">{description}</p>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function DetailsSkeleton() {
  return (
    <div className="mt-6 grid gap-6 md:grid-cols-2">
      <Skeleton className="aspect-square rounded-xl" />
      <div className="space-y-4">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export default function ProductPage(props: Props) {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-8">
      <Suspense fallback={<DetailsSkeleton />}>
        <ProductDetails {...props} />
      </Suspense>
    </div>
  );
}
