"use client";

import { useLocale, useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

const SHORT_LABEL: Record<AppLocale, string> = { gu: "ગુ", en: "EN" };

/**
 * Segmented ગુ / EN switch. Navigating to the other locale makes the proxy
 * store it in the NEXT_LOCALE cookie, so the choice is remembered.
 */
export function LanguageSwitcher() {
  const t = useTranslations("Nav");
  const current = useLocale();
  const pathname = usePathname();

  return (
    <div
      role="group"
      aria-label={t("language")}
      className="flex h-11 items-center rounded-xl border bg-card p-1"
    >
      {(["gu", "en"] as const).map((loc) => {
        const active = loc === current;
        return active ? (
          <span
            key={loc}
            aria-current="true"
            lang={loc}
            className="flex h-full min-w-11 items-center justify-center rounded-lg bg-primary px-2 text-sm font-semibold text-primary-foreground"
          >
            {SHORT_LABEL[loc]}
          </span>
        ) : (
          <Link
            key={loc}
            href={pathname}
            locale={loc}
            lang={loc}
            hrefLang={loc}
            className="flex h-full min-w-11 items-center justify-center rounded-lg px-2 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            {/* Accessible name starts with the visible text (WCAG 2.5.3). */}
            {SHORT_LABEL[loc]}
            <span className="sr-only"> – {t("switchToLanguage")}</span>
          </Link>
        );
      })}
    </div>
  );
}
