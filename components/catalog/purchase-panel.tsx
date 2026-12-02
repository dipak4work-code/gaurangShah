"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import {
  ItemActions,
  type ActionProduct,
  type ActionVariant,
} from "@/components/list/item-actions";
import { formatPrice } from "@/lib/format";

import { StockBadge } from "./stock-badge";
import { VariantChips } from "./variant-chips";

/** Product page: choose size → price/stock → quantity, Add to list, Enquire. */
export function PurchasePanel({
  product,
  variants,
}: {
  product: ActionProduct;
  variants: ActionVariant[];
}) {
  const t = useTranslations("Catalog");
  const locale = useLocale();
  const initial = variants.find((v) => v.inStock) ?? variants[0];
  const [selectedId, setSelectedId] = useState(initial.id);
  const selected = variants.find((v) => v.id === selectedId) ?? initial;

  return (
    <section
      aria-label={t("chooseSize")}
      className="space-y-4 rounded-2xl bg-card p-4 shadow-card"
    >
      <div className="space-y-2">
        <p className="font-semibold">{t("chooseSize")}</p>
        <VariantChips
          variants={variants}
          selectedId={selected.id}
          onSelect={setSelectedId}
          name={product.name}
        />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <p className="text-3xl font-bold" aria-live="polite">
          {formatPrice(selected.price, locale)}
          <span className="sr-only"> / {selected.label}</span>
        </p>
        <StockBadge inStock={selected.inStock} />
      </div>
      <ItemActions product={product} variant={selected} />
    </section>
  );
}
