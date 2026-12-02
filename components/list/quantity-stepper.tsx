"use client";

import { MinusIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { MAX_QTY } from "@/lib/list/store";
import { cn } from "@/lib/utils";

/** − 1 + stepper with 44px buttons. */
export function QuantityStepper({
  value,
  onChange,
  label,
  className,
}: {
  value: number;
  onChange: (next: number) => void;
  /** Accessible name, e.g. "Quantity: Toor Dal 1 kg". */
  label: string;
  className?: string;
}) {
  const t = useTranslations("List");
  const btn =
    "flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground hover:bg-secondary disabled:opacity-40";

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "flex items-center justify-between rounded-xl border bg-card",
        className,
      )}
    >
      <button
        type="button"
        className={btn}
        aria-label={t("decrease")}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <MinusIcon aria-hidden className="size-5" />
      </button>
      <span
        aria-live="polite"
        aria-atomic
        className="min-w-8 text-center text-lg font-bold tabular-nums"
      >
        {value}
      </span>
      <button
        type="button"
        className={btn}
        aria-label={t("increase")}
        disabled={value >= MAX_QTY}
        onClick={() => onChange(value + 1)}
      >
        <PlusIcon aria-hidden className="size-5" />
      </button>
    </div>
  );
}
