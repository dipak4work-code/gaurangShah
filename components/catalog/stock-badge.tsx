import { CircleCheckIcon, CircleXIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

export function StockBadge({
  inStock,
  className,
}: {
  inStock: boolean;
  className?: string;
}) {
  const t = useTranslations("Catalog");
  const Icon = inStock ? CircleCheckIcon : CircleXIcon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-sm font-medium",
        inStock ? "text-brand" : "text-destructive",
        className,
      )}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      {inStock ? t("inStock") : t("outOfStock")}
    </span>
  );
}
