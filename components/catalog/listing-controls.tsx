"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useOptimistic, useTransition } from "react";

import { usePathname, useRouter } from "@/i18n/navigation";
import type { ListingOptions, SortKey } from "@/lib/catalog/listing";
import { cn } from "@/lib/utils";

/** "In stock only" toggle + sort select. State lives in the URL (?stock=1&sort=…). */
export function ListingControls({ options }: { options: ListingOptions }) {
  const t = useTranslations("Catalog");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  // Reflect the change immediately; the URL (and list) catch up in the transition.
  const [shown, setShown] = useOptimistic(options);

  // Build the URL from the full optimistic state, not the (possibly not yet
  // updated) address bar, so quick successive changes never drop each other.
  function update(next: ListingOptions) {
    const params = new URLSearchParams(searchParams.toString());
    if (next.inStockOnly) params.set("stock", "1");
    else params.delete("stock");
    if (next.sort === "name") params.delete("sort");
    else params.set("sort", next.sort);
    const query = Object.fromEntries(params.entries());
    startTransition(() => {
      setShown(next);
      router.replace({ pathname, query }, { scroll: false });
    });
  }

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3",
        pending && "opacity-70",
      )}
      aria-busy={pending}
    >
      <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border bg-card px-3 font-medium">
        <input
          type="checkbox"
          className="size-5 accent-(--brand-green)"
          checked={shown.inStockOnly}
          onChange={(e) => update({ ...shown, inStockOnly: e.target.checked })}
        />
        {t("inStockOnly")}
      </label>

      <label className="flex min-h-11 items-center gap-2 font-medium">
        <span className="text-muted-foreground">{t("sortLabel")}</span>
        <select
          className="h-11 rounded-xl border border-input bg-card px-3 text-base"
          value={shown.sort}
          onChange={(e) => {
            const sort = e.target.value as SortKey;
            update({ ...shown, sort });
          }}
        >
          <option value="name">{t("sortName")}</option>
          <option value="price-asc">{t("sortPriceAsc")}</option>
          <option value="price-desc">{t("sortPriceDesc")}</option>
        </select>
      </label>
    </div>
  );
}
