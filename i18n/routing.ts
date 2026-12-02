import { defineRouting } from "next-intl/routing";

export const locales = ["gu", "en"] as const;
export type AppLocale = (typeof locales)[number];

export const routing = defineRouting({
  locales,
  // Gujarati is the default for every first-time visitor (spec: `gu` default).
  defaultLocale: "gu",
  localePrefix: "always",
  // Remember the visitor's language choice on their device for a year.
  localeCookie: { name: "NEXT_LOCALE", maxAge: 60 * 60 * 24 * 365 },
});
