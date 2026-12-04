import type { Metadata } from "next";
import { ArrowRightIcon } from "lucide-react";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";

import { toCardProduct } from "@/components/catalog/card-data";
import { CategoryGrid } from "@/components/catalog/category-grid";
import { ProductCard } from "@/components/catalog/product-card";
import { SearchForm } from "@/components/catalog/search-form";
import { OfferCard, offerHref } from "@/components/offers/offer-card";
import { ShopInfo, ShopMap } from "@/components/shop/shop-info";
import { Link } from "@/i18n/navigation";
import { getAllProducts, getCategories } from "@/lib/data/catalog";
import { getCurrentOffers } from "@/lib/data/offers";
import { cn } from "@/lib/utils";
import { getShopSettings } from "@/lib/data/shop-settings";
import banner from "@/public/brand/banner.png";
import { seo } from "@/lib/seo";
import { JsonLd } from "@/components/seo/json-ld";
import { siteBase } from "@/lib/seo";
import { storeJsonLd } from "@/lib/structured-data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");
  return seo({ path: "/", description: t("description") });
}

function SectionHeading({
  id,
  title,
  href,
  linkLabel,
}: {
  id: string;
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-2">
      <h2
        id={id}
        className="relative pl-3 text-xl font-bold before:absolute before:top-1/2 before:left-0 before:h-5 before:w-1 before:-translate-y-1/2 before:rounded-full before:bg-saffron"
      >
        {title}
      </h2>
      {href && (
        <Link
          href={href}
          className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand underline-offset-4 hover:underline"
        >
          {linkLabel}
          <ArrowRightIcon aria-hidden className="size-4" />
        </Link>
      )}
    </div>
  );
}

export default async function HomePage() {
  const [locale, t, shop, categories, products, offers] = await Promise.all([
    getLocale(),
    getTranslations("Home"),
    getShopSettings(),
    getCategories(),
    getAllProducts(),
    getCurrentOffers(),
  ]);
  const shownOffers = offers.slice(0, 3);
  const featured = products
    .filter((p) => p.isFeatured)
    .map((p) => toCardProduct(p, locale, categories));

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 pt-5 pb-8">
      <JsonLd data={storeJsonLd(shop, locale, `${siteBase()}/${locale}`)} />
      <header className="space-y-2 text-center">
        {/* Shop logo banner (Gujarati artwork). Multiply blend drops its white backdrop so it sits on the page colour instead of looking like a second header; the h1 carries the same text for screen readers and search. */}
        <Image
          src={banner}
          alt=""
          priority
          sizes="(min-width: 1152px) 1120px, 100vw"
          className="mx-auto h-auto w-full max-w-4xl mix-blend-multiply"
        />
        <h1 className="sr-only">
          {t("welcome", { shopName: shop.shopName[locale] })}
        </h1>
        <p className="text-lg text-muted-foreground">{t("tagline")}</p>
      </header>

      {offers.length > 0 && (
        <section aria-labelledby="offers-heading">
          <SectionHeading
            id="offers-heading"
            title={t("offersHeading")}
            href="/offers"
            linkLabel={t("seeAll")}
          />
          {/* Compact grid (up to 3 offers; "See all" has the rest): no sideways scrolling, and each card stays small. */}
          <ul
            className={cn(
              "grid gap-3",
              shownOffers.length === 2 && "sm:grid-cols-2",
              shownOffers.length >= 3 && "sm:grid-cols-2 lg:grid-cols-3",
            )}
          >
            {shownOffers.map((offer, i) => (
              <li key={offer.id}>
                <OfferCard
                  offer={offer}
                  href={offerHref(offer, products, categories)}
                  locale={locale}
                  priority={i === 0}
                  wide={shownOffers.length === 1}
                  className="h-full"
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <SearchForm />

      <section aria-labelledby="categories-heading">
        <SectionHeading
          id="categories-heading"
          title={t("categoriesHeading")}
          href="/products"
          linkLabel={t("seeAll")}
        />
        <CategoryGrid categories={categories} locale={locale} />
      </section>

      {featured.length > 0 && (
        <section aria-labelledby="featured-heading">
          <SectionHeading
            id="featured-heading"
            title={t("featuredHeading")}
            href="/products"
            linkLabel={t("seeAll")}
          />
          {/* A wrapping grid, not a sideways scroller: every item is visible without scrolling. */}
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
            {featured.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section
        aria-labelledby="visit-heading"
        className="grid gap-4 md:grid-cols-2"
      >
        <div>
          <SectionHeading id="visit-heading" title={t("visitHeading")} />
          <ShopInfo shop={shop} locale={locale} />
        </div>
        <div className="md:pt-14">
          <ShopMap shop={shop} locale={locale} />
        </div>
      </section>
    </div>
  );
}
