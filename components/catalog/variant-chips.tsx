"use client";

import { useTranslations } from "next-intl";
import { useRef } from "react";

import { cn } from "@/lib/utils";

type Variant = { id: string; label: string; inStock: boolean };

/**
 * Segmented size selector (radio group). Out-of-stock sizes are shown but
 * disabled. Arrow keys move between enabled sizes.
 */
export function VariantChips({
  variants,
  selectedId,
  onSelect,
  name,
}: {
  variants: Variant[];
  selectedId: string;
  onSelect: (id: string) => void;
  name: string;
}) {
  const t = useTranslations("Catalog");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function move(from: number, step: 1 | -1) {
    for (let i = 1; i <= variants.length; i++) {
      const idx = (from + step * i + variants.length) % variants.length;
      if (variants[idx].inStock) {
        onSelect(variants[idx].id);
        refs.current[idx]?.focus();
        return;
      }
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label={`${t("chooseSize")}: ${name}`}
      className="flex flex-wrap gap-1.5"
    >
      {variants.map((v, i) => {
        const selected = v.id === selectedId;
        return (
          <button
            key={v.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={
              v.inStock ? v.label : t("sizeOutOfStock", { label: v.label })
            }
            disabled={!v.inStock}
            tabIndex={selected ? 0 : -1}
            onClick={() => onSelect(v.id)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                e.preventDefault();
                move(i, 1);
              } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                e.preventDefault();
                move(i, -1);
              }
            }}
            className={cn(
              "min-h-11 min-w-11 rounded-xl border px-2.5 text-sm font-semibold whitespace-nowrap transition-colors",
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-card text-foreground hover:border-primary",
              !v.inStock &&
                "border-dashed bg-muted text-muted-foreground line-through",
            )}
          >
            {v.label}
          </button>
        );
      })}
    </div>
  );
}
