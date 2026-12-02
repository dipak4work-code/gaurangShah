import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { QuickUpdate } from "@/components/admin/quick-update";
import { getAdminProducts } from "@/lib/data/admin";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.quick");
  return { title: t("title") };
}

export default async function QuickUpdatePage() {
  const t = await getTranslations("Admin.quick");
  const products = await getAdminProducts();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
      </div>
      <QuickUpdate
        products={products.map((p) => ({
          id: p.id,
          nameEn: p.nameEn,
          nameGu: p.nameGu,
          brand: p.brand,
          isActive: p.isActive,
          variants: p.variants.map((v) => ({
            id: v.id,
            label: v.label,
            price: v.price,
            inStock: v.inStock,
          })),
        }))}
      />
    </div>
  );
}
