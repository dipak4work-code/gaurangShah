import { MailIcon, MessageCircleIcon, PhoneIcon } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { ContactForm } from "@/components/enquiry/contact-form";
import { PageHeader } from "@/components/layout/page-header";
import { ShopInfo, ShopMap } from "@/components/shop/shop-info";
import { telHref } from "@/components/shop/shop-links";
import { getShopSettings } from "@/lib/data/shop-settings";
import { buildWaLink } from "@/lib/whatsapp";
import { seo, siteBase } from "@/lib/seo";
import { JsonLd } from "@/components/seo/json-ld";
import { storeJsonLd } from "@/lib/structured-data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Contact");
  return seo({ path: "/contact", title: t("title"), description: t("intro") });
}

const rowClass =
  "flex min-h-14 items-center gap-3 rounded-2xl bg-card px-4 py-3 shadow-card hover:bg-secondary";

export default async function ContactPage() {
  const [locale, t, tFooter, tNav, shop] = await Promise.all([
    getLocale(),
    getTranslations("Contact"),
    getTranslations("Footer"),
    getTranslations("Nav"),
    getShopSettings(),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-8">
      <JsonLd data={storeJsonLd(shop, locale, `${siteBase()}/${locale}`)} />
      <PageHeader title={t("title")} intro={t("intro")} />

      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="reach-heading" className="space-y-3">
          <h2 id="reach-heading" className="text-xl font-bold">
            {t("reachHeading")}
          </h2>
          <ul className="space-y-2">
            {shop.phone && (
              <li>
                <a href={telHref(shop.phone)} className={rowClass}>
                  <PhoneIcon aria-hidden className="size-6 text-brand" />
                  <span>
                    <span className="block text-sm text-muted-foreground">
                      {tFooter("phone")}
                    </span>
                    <span className="font-semibold">{shop.phone}</span>
                  </span>
                </a>
              </li>
            )}
            {shop.whatsappNumber && (
              <li>
                <a
                  href={buildWaLink(shop.whatsappNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={rowClass}
                >
                  <span className="flex size-8 items-center justify-center rounded-full bg-whatsapp text-whatsapp-ink">
                    <MessageCircleIcon aria-hidden className="size-5" />
                  </span>
                  <span className="font-semibold">
                    {tNav("chatOnWhatsApp")}
                  </span>
                </a>
              </li>
            )}
            {shop.email && (
              <li>
                <a href={`mailto:${shop.email}`} className={rowClass}>
                  <MailIcon aria-hidden className="size-6 text-brand" />
                  <span>
                    <span className="block text-sm text-muted-foreground">
                      {tFooter("email")}
                    </span>
                    <span className="font-semibold break-all">
                      {shop.email}
                    </span>
                  </span>
                </a>
              </li>
            )}
          </ul>
          <ContactForm />
        </section>

        <section aria-labelledby="find-heading" className="space-y-3">
          <h2 id="find-heading" className="text-xl font-bold">
            {t("findHeading")}
          </h2>
          <ShopInfo shop={shop} locale={locale} />
          <ShopMap shop={shop} locale={locale} />
        </section>
      </div>
    </div>
  );
}
