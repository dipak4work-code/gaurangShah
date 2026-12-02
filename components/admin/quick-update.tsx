"use client";

import { SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { quickUpdateVariant } from "@/app/actions/admin-catalog";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

type QVariant = { id: string; label: string; price: number; inStock: boolean };
type QProduct = {
  id: string;
  nameEn: string;
  nameGu: string | null;
  brand: string | null;
  isActive: boolean;
  variants: QVariant[];
};

const MAX_SHOWN = 40;

/** Search → inline price fields (save on blur/Enter) + stock toggles (save on tap). */
export function QuickUpdate({ products }: { products: QProduct[] }) {
  const t = useTranslations("Admin.quick");
  const tc = useTranslations("Admin.common");
  const [query, setQuery] = useState("");
  // Optimistic overrides keyed by variant id.
  const [state, setState] = useState<
    Record<string, { price: number; inStock: boolean }>
  >({});

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? products.filter((p) =>
          [p.nameEn, p.nameGu ?? "", p.brand ?? ""].some((s) =>
            s.toLowerCase().includes(q),
          ),
        )
      : products;
    return list;
  }, [products, query]);

  const current = (v: QVariant) =>
    state[v.id] ?? { price: v.price, inStock: v.inStock };

  async function save(
    product: QProduct,
    v: QVariant,
    patch: { price?: number; inStock?: boolean },
  ) {
    const before = current(v);
    const next = { ...before, ...patch };
    setState((s) => ({ ...s, [v.id]: next }));
    try {
      const res = await quickUpdateVariant({ id: v.id, ...patch });
      if (!res.ok) throw new Error(res.error);
      toast.success(
        patch.price !== undefined
          ? t("priceSaved", {
              name: product.nameEn,
              label: v.label,
              price: next.price,
            })
          : t("stockSaved", {
              name: product.nameEn,
              label: v.label,
              state: next.inStock ? t("inStock") : t("outOfStock"),
            }),
      );
    } catch (err) {
      setState((s) => ({ ...s, [v.id]: before }));
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      toast.error(
        offline
          ? tc("offline")
          : err instanceof Error && err.message === "invalidPrice"
            ? t("invalidPrice")
            : tc("error"),
      );
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <label htmlFor="quick-search" className="sr-only">
          {t("searchLabel")}
        </label>
        <SearchIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <input
          id="quick-search"
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
          autoComplete="off"
          className="h-12 w-full rounded-xl border border-input bg-card pr-3 pl-10 text-base"
        />
      </div>
      <p className="text-sm text-muted-foreground" role="status">
        {t("showing", {
          shown: Math.min(matches.length, MAX_SHOWN),
          total: products.length,
        })}
      </p>

      <ul className="space-y-3">
        {matches.slice(0, MAX_SHOWN).map((p) => (
          <li key={p.id} className="rounded-2xl bg-card p-3 shadow-card">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-2">
              <h2 className="font-bold">
                {p.nameEn}
                {p.nameGu && (
                  <span className="ml-2 font-normal text-muted-foreground">
                    {p.nameGu}
                  </span>
                )}
              </h2>
              {!p.isActive && (
                <span className="rounded-full bg-muted px-2 text-sm text-muted-foreground">
                  {t("hiddenProduct")}
                </span>
              )}
            </div>
            <ul className="divide-y">
              {p.variants.map((v) => (
                <VariantRow
                  key={v.id}
                  product={p}
                  variant={v}
                  value={current(v)}
                  onSave={save}
                />
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

function VariantRow({
  product,
  variant,
  value,
  onSave,
}: {
  product: QProduct;
  variant: QVariant;
  value: { price: number; inStock: boolean };
  onSave: (
    p: QProduct,
    v: QVariant,
    patch: { price?: number; inStock?: boolean },
  ) => void;
}) {
  const t = useTranslations("Admin.quick");
  const [draft, setDraft] = useState<string | null>(null);
  const priceId = `price-${variant.id}`;
  const shown = draft ?? String(value.price);

  function commit() {
    if (draft === null) return;
    const n = Number(draft.replace(",", "."));
    setDraft(null);
    if (!Number.isFinite(n) || n < 0 || draft.trim() === "") {
      toast.error(t("invalidPrice"));
      return;
    }
    if (n !== value.price) onSave(product, variant, { price: n });
  }

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
      <span className="w-24 shrink-0 font-semibold">{variant.label}</span>
      <label htmlFor={priceId} className="sr-only">
        {`${t("price")}: ${product.nameEn} ${variant.label}`}
      </label>
      <div className="relative">
        <span
          aria-hidden
          className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
        >
          ₹
        </span>
        <input
          id={priceId}
          inputMode="decimal"
          value={shown}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setDraft(null);
          }}
          className="h-11 w-28 rounded-xl border border-input bg-background pr-2 pl-7 text-right text-lg font-bold tabular-nums"
        />
      </div>
      <label className="ml-auto flex min-h-11 cursor-pointer items-center gap-2">
        <span
          className={cn(
            "text-sm font-medium",
            value.inStock ? "text-brand" : "text-destructive",
          )}
        >
          {value.inStock ? t("inStock") : t("outOfStock")}
        </span>
        <Switch
          checked={value.inStock}
          onCheckedChange={(checked) =>
            onSave(product, variant, { inStock: checked })
          }
          aria-label={`${t("inStock")}: ${product.nameEn} ${variant.label}`}
        />
      </label>
    </li>
  );
}
