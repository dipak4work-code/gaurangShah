"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import {
  formatTime,
  getOpenStatus,
  weekdayName,
  type WorkingHours,
} from "@/lib/shop/hours";
import { cn } from "@/lib/utils";

// A clock that ticks once a minute. On the server (and during hydration) it
// returns null, so the static HTML never shows a stale "Open now".
function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
}
const getMinute = () => Math.floor(Date.now() / 60_000);
const getServerMinute = () => null;

export function OpenNowBadge({ hours }: { hours: WorkingHours }) {
  const t = useTranslations("Hours");
  const locale = useLocale();
  const minute = useSyncExternalStore(subscribe, getMinute, getServerMinute);

  if (minute === null) {
    return (
      <span
        className="inline-block h-8 w-36 animate-pulse rounded-full bg-muted"
        aria-hidden
      />
    );
  }

  const status = getOpenStatus(hours, new Date(minute * 60_000));
  let detail: string | null = null;
  if (status.open) {
    detail = t("closesAt", { time: formatTime(status.closesAt, locale) });
  } else if (status.opensAt) {
    const time = formatTime(status.opensAt, locale);
    detail =
      status.opensDay === null
        ? t("opensAt", { time })
        : t("opensDayAt", { day: weekdayName(status.opensDay, locale), time });
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold",
          status.open
            ? "bg-secondary text-brand"
            : "bg-destructive/10 text-destructive",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "size-2.5 rounded-full",
            status.open ? "bg-brand" : "bg-destructive",
          )}
        />
        {status.open ? t("openNow") : t("closedNow")}
      </span>
      {detail && (
        <span className="text-sm text-muted-foreground">{detail}</span>
      )}
    </span>
  );
}
