import { ClockIcon, MapPinIcon, PhoneIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { telHref } from "@/components/shop/shop-links";
import { getShopSettings } from "@/lib/data/shop-settings";
import { summarizeHours } from "@/lib/shop/hours";

const QUICK_LINKS = [
  { key: "about", href: "/about" },
  { key: "offers", href: "/offers" },
  { key: "contact", href: "/contact" },
  { key: "privacy", href: "/privacy" },
] as const;

/** Footer on every public page: shop identity, hours, compliance numbers. */
export async function SiteFooter() {
  const locale = await getLocale();
  const t = await getTranslations("Footer");
  const tNav = await getTranslations("Nav");
  const tHours = await getTranslations("Hours");
  const shop = await getShopSettings();
  const hours = summarizeHours(shop.workingHours, locale, {
    daily: tHours("daily"),
    closed: tHours("closed"),
  });

  return (
    <footer className="mt-12 border-t bg-card">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
        <section aria-labelledby="footer-shop" className="space-y-3">
          <h2 id="footer-shop" className="text-lg font-bold text-brand">
            {shop.shopName[locale]}
          </h2>
          <p className="flex gap-2 text-muted-foreground">
            <MapPinIcon aria-hidden className="mt-1 size-5 shrink-0" />
            <span>
              <span className="sr-only">{t("address")}: </span>
              {shop.address[locale]}
            </span>
          </p>
          <p className="flex items-center gap-2">
            <PhoneIcon
              aria-hidden
              className="size-5 shrink-0 text-muted-foreground"
            />
            <span className="sr-only">{t("phone")}: </span>
            <a
              href={telHref(shop.phone)}
              className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline"
            >
              {shop.phone}
            </a>
          </p>
        </section>

        <section aria-labelledby="footer-hours" className="space-y-3">
          <h2
            id="footer-hours"
            className="flex items-center gap-2 font-semibold"
          >
            <ClockIcon aria-hidden className="size-5 text-muted-foreground" />
            {t("hours")}
          </h2>
          <ul className="space-y-1 text-muted-foreground">
            {hours.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <dl className="space-y-1 pt-2 text-sm text-muted-foreground">
            {shop.fssaiNumber && (
              <div className="flex flex-wrap gap-x-2">
                <dt>{t("fssai")}</dt>
                <dd className="font-medium text-foreground">
                  {shop.fssaiNumber}
                </dd>
              </div>
            )}
            {shop.gstin && (
              <div className="flex flex-wrap gap-x-2">
                <dt>{t("gstin")}</dt>
                <dd className="font-medium text-foreground">{shop.gstin}</dd>
              </div>
            )}
          </dl>
        </section>

        <nav aria-labelledby="footer-links" className="space-y-3">
          <h2 id="footer-links" className="font-semibold">
            {t("quickLinks")}
          </h2>
          <ul className="grid grid-cols-2 gap-x-4 md:grid-cols-1">
            {QUICK_LINKS.map(({ key, href }) => (
              <li key={key}>
                <Link
                  href={href}
                  className="inline-flex min-h-11 items-center text-brand underline-offset-4 hover:underline"
                >
                  {tNav(key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t">
        <div className="mx-auto max-w-6xl space-y-1 px-4 py-4 text-sm text-muted-foreground">
          <p>{t("catalogNotice")}</p>
          <p>{t("rights", { shopName: shop.shopName[locale] })}</p>
          <p>
            {t("designedBy")}{" "}
            <a
              href="https://kartavyam.com/"
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline"
            >
              Kartavyam
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
