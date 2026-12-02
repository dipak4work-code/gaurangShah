"use client";

import { MessageSquareTextIcon, ShoppingBasketIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { useEnquiryUi } from "@/lib/enquiry/store";
import { useListStore } from "@/lib/list/store";
import { cn } from "@/lib/utils";

import { QuantityStepper } from "./quantity-stepper";

export type ActionProduct = {
  id: string;
  slug: string;
  nameEn: string;
  nameGu: string | null;
  /** Display name in the current language. */
  name: string;
};
export type ActionVariant = {
  id: string;
  label: string;
  price: number;
  inStock: boolean;
};

/**
 * Quantity stepper + "Add to list" + "Enquire" for the selected size.
 * `compact` = product card layout; otherwise the larger product-page layout.
 */
export function ItemActions({
  product,
  variant,
  compact = false,
}: {
  product: ActionProduct;
  variant: ActionVariant;
  compact?: boolean;
}) {
  const t = useTranslations("List");
  const tEnq = useTranslations("Enquiry");
  const router = useRouter();
  const add = useListStore((s) => s.add);
  const openEnquiry = useEnquiryUi((s) => s.openFor);
  const [qty, setQty] = useState(1);

  function addToList() {
    add(
      {
        variantId: variant.id,
        productId: product.id,
        slug: product.slug,
        nameEn: product.nameEn,
        nameGu: product.nameGu,
        label: variant.label,
        price: variant.price,
      },
      qty,
    );
    toast.success(t("added"), {
      description: `${product.name} ${variant.label} × ${qty}`,
      action: { label: t("view"), onClick: () => router.push("/list") },
    });
    setQty(1);
  }

  return (
    <div
      className={cn(
        "space-y-2",
        !compact &&
          "sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:space-y-0",
      )}
    >
      <QuantityStepper
        value={qty}
        onChange={setQty}
        label={`${t("quantity")}: ${product.name} ${variant.label}`}
        className={compact ? "w-full" : "w-full sm:w-40"}
      />
      <Button
        type="button"
        size={compact ? "default" : "lg"}
        className={cn("w-full", !compact && "sm:w-auto")}
        disabled={!variant.inStock}
        onClick={addToList}
      >
        <ShoppingBasketIcon aria-hidden data-icon="inline-start" />
        {t("addToList")}
      </Button>
      <Button
        type="button"
        variant={compact ? "link" : "outline"}
        size={compact ? "sm" : "lg"}
        className={cn(
          "w-full",
          compact && "h-11 px-0",
          !compact && "sm:w-auto",
        )}
        aria-label={tEnq("enquireAbout", {
          name: `${product.name} ${variant.label}`,
        })}
        onClick={() =>
          openEnquiry({
            productId: product.id,
            variantId: variant.id,
            name: product.name,
            label: variant.label,
            qty,
          })
        }
      >
        <MessageSquareTextIcon aria-hidden data-icon="inline-start" />
        {tEnq("enquire")}
      </Button>
    </div>
  );
}
