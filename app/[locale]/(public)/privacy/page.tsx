import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { telHref } from "@/components/shop/shop-links";
import { getShopSettings } from "@/lib/data/shop-settings";
import { buildWaLink } from "@/lib/whatsapp";
import { seo } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Privacy");
  return seo({ path: "/privacy", title: t("title") });
}

const SECTIONS = [
  ["collectHeading", "collectBody"],
  ["whyHeading", "whyBody"],
  ["consentHeading", "consentBody"],
  ["keepHeading", "keepBody"],
  ["whatsappHeading", "whatsappBody"],
  ["deviceHeading", "deviceBody"],
  ["rightsHeading", "rightsBody"],
] as const;

export default async function PrivacyPage() {
  const [locale, t, tFooter, shop] = await Promise.all([
    getLocale(),
    getTranslations("Privacy"),
    getTranslations("Footer"),
    getShopSettings(),
  ]);
  const shopName = shop.shopName[locale];

  return (
    <article className="mx-auto max-w-3xl px-4 pb-8">
      <PageHeader title={t("title")} intro={t("updated")} />
      <div className="space-y-6 rounded-2xl bg-card p-5 shadow-card md:p-8">
        <p className="text-lg">{t("intro", { shopName })}</p>
        {SECTIONS.map(([heading, body]) => (
          <section key={heading} className="space-y-1">
            <h2 className="text-lg font-bold">{t(heading)}</h2>
            <p>{t(body)}</p>
          </section>
        ))}
        <section className="space-y-1">
          <h2 className="text-lg font-bold">{t("contactHeading")}</h2>
          <p className="font-semibold">{shopName}</p>
          {shop.address[locale] && <p>{shop.address[locale]}</p>}
          <ul className="space-y-1">
            {shop.phone && (
              <li>
                {tFooter("phone")}:{" "}
                <a
                  href={telHref(shop.phone)}
                  className="text-brand underline underline-offset-4"
                >
                  {shop.phone}
                </a>
              </li>
            )}
            {shop.whatsappNumber && (
              <li>
                WhatsApp:{" "}
                <a
                  href={buildWaLink(shop.whatsappNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand underline underline-offset-4"
                >
                  +{shop.whatsappNumber}
                </a>
              </li>
            )}
            {shop.email && (
              <li>
                {tFooter("email")}:{" "}
                <a
                  href={`mailto:${shop.email}`}
                  className="text-brand underline underline-offset-4"
                >
                  {shop.email}
                </a>
              </li>
            )}
          </ul>
        </section>
      </div>
    </article>
  );
}
