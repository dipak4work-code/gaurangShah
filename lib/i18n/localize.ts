import type { AppLocale } from "@/i18n/routing";

/** Gujarati text when available on the Gujarati site, otherwise English. */
export function pick(
  locale: AppLocale | string,
  en: string,
  gu: string | null | undefined,
): string {
  return locale === "gu" && gu && gu.trim() ? gu : en;
}

/** Same, for optional fields where English may also be empty. */
export function pickOptional(
  locale: AppLocale | string,
  en: string | null | undefined,
  gu: string | null | undefined,
): string | null {
  if (locale === "gu" && gu && gu.trim()) return gu;
  return en && en.trim() ? en : null;
}
