import {
  BadgeCheckIcon,
  LeafIcon,
  MessageCircleIcon,
  StoreIcon,
  TagIcon,
} from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { getShopSettings } from "@/lib/data/shop-settings";
import { seo } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tm] = await Promise.all([
    getTranslations("About"),
    getTranslations("Metadata"),
  ]);
  return seo({
    path: "/about",
    title: t("title"),
    description: tm("description"),
  });
}

export default async function AboutPage() {
  const [locale, t, tFooter, shop] = await Promise.all([
    getLocale(),
    getTranslations("About"),
    getTranslations("Footer"),
    getShopSettings(),
  ]);
  const about = shop.about[locale];
  const reasons = [
    { icon: LeafIcon, text: t("fresh") },
    { icon: TagIcon, text: t("fair") },
    { icon: StoreIcon, text: t("local") },
    { icon: MessageCircleIcon, text: t("list") },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 pb-8">
      <PageHeader title={t("title")} />

      {about && (
        <div className="rounded-2xl bg-card p-5 text-lg shadow-card">
          <p className="whitespace-pre-line">{about}</p>
        </div>
      )}

      <section aria-labelledby="why-heading">
        <h2 id="why-heading" className="mb-3 text-xl font-bold">
          {t("whyHeading")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {reasons.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-card"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-brand">
                <Icon aria-hidden className="size-6" />
              </span>
              <span className="font-medium">{text}</span>
            </li>
          ))}
        </ul>
      </section>

      {(shop.fssaiNumber || shop.gstin) && (
        <section
          aria-labelledby="reg-heading"
          className="rounded-2xl bg-card p-5 shadow-card"
        >
          <h2
            id="reg-heading"
            className="mb-2 flex items-center gap-2 text-lg font-bold"
          >
            <BadgeCheckIcon aria-hidden className="size-5 text-brand" />
            {t("registeredHeading")}
          </h2>
          <dl className="space-y-1">
            {shop.fssaiNumber && (
              <div className="flex flex-wrap gap-x-2">
                <dt className="text-muted-foreground">{tFooter("fssai")}</dt>
                <dd className="font-medium">{shop.fssaiNumber}</dd>
              </div>
            )}
            {shop.gstin && (
              <div className="flex flex-wrap gap-x-2">
                <dt className="text-muted-foreground">{tFooter("gstin")}</dt>
                <dd className="font-medium">{shop.gstin}</dd>
              </div>
            )}
          </dl>
        </section>
      )}
    </div>
  );
}
