import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { OfferCard, offerHref } from "@/components/offers/offer-card";
import { getAllProducts, getCategories } from "@/lib/data/catalog";
import { getCurrentOffers } from "@/lib/data/offers";
import { seo } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Offers");
  return seo({ path: "/offers", title: t("title"), description: t("intro") });
}

export default async function OffersPage() {
  const [locale, t, offers, products, categories] = await Promise.all([
    getLocale(),
    getTranslations("Offers"),
    getCurrentOffers(),
    getAllProducts(),
    getCategories(),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-8">
      <PageHeader title={t("title")} intro={t("intro")} />
      {offers.length > 0 ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {offers.map((offer, i) => (
            <li key={offer.id}>
              <OfferCard
                offer={offer}
                href={offerHref(offer, products, categories)}
                locale={locale}
                priority={i === 0}
                className="h-full"
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl bg-card p-8 text-center text-lg shadow-card">
          {t("none")}
        </p>
      )}
    </div>
  );
}
