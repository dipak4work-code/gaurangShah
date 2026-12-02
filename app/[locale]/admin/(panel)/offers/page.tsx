import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { OfferManager } from "@/components/admin/offer-manager";
import { getAdminCategories, getAdminProducts } from "@/lib/data/admin";
import { getAdminOffers } from "@/lib/data/admin-ops";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.offers");
  return { title: t("title") };
}

export default async function AdminOffersPage() {
  const [t, offers, products, categories] = await Promise.all([
    getTranslations("Admin.offers"),
    getAdminOffers(),
    getAdminProducts(),
    getAdminCategories(),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <OfferManager
        offers={offers}
        products={products.map((p) => ({ id: p.id, name: p.nameEn }))}
        categories={categories.map((c) => ({ id: c.id, name: c.nameEn }))}
      />
    </div>
  );
}
