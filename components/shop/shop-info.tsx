import {
  MapPinIcon,
  MessageCircleIcon,
  NavigationIcon,
  PhoneIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import type { ShopSettings } from "@/lib/data/shop-settings";
import { summarizeHours } from "@/lib/shop/hours";
import { buildWaLink } from "@/lib/whatsapp";

import { OpenNowBadge } from "./open-now-badge";
import { directionsUrl, safeMapEmbedUrl, telHref } from "./shop-links";

/** Open-now status, hours, address and Call / WhatsApp / Directions buttons. */
export async function ShopInfo({
  shop,
  locale,
}: {
  shop: ShopSettings;
  locale: "gu" | "en";
}) {
  const [t, tHours] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Hours"),
  ]);
  const hours = summarizeHours(shop.workingHours, locale, {
    daily: tHours("daily"),
    closed: tHours("closed"),
  });
  const directions = directionsUrl(shop, locale);

  return (
    <div className="space-y-4 rounded-2xl bg-card p-4 shadow-card md:p-6">
      <OpenNowBadge hours={shop.workingHours} />
      <ul className="space-y-1">
        {hours.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {shop.address[locale] && (
        <p className="flex gap-2 text-muted-foreground">
          <MapPinIcon aria-hidden className="mt-1 size-5 shrink-0" />
          {shop.address[locale]}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {shop.phone && (
          <Button asChild variant="outline">
            <a href={telHref(shop.phone)}>
              <PhoneIcon aria-hidden data-icon="inline-start" />
              {t("callShop")}
            </a>
          </Button>
        )}
        {shop.whatsappNumber && (
          <Button
            asChild
            className="bg-whatsapp text-whatsapp-ink hover:bg-whatsapp/85"
          >
            <a
              href={buildWaLink(shop.whatsappNumber)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircleIcon aria-hidden data-icon="inline-start" />
              {t("whatsappShop")}
            </a>
          </Button>
        )}
        {directions && (
          <Button asChild variant="outline">
            <a href={directions} target="_blank" rel="noopener noreferrer">
              <NavigationIcon aria-hidden data-icon="inline-start" />
              {t("directions")}
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}

/** Lazy Google Maps embed (only when a valid embed URL is configured). */
export async function ShopMap({
  shop,
  locale,
}: {
  shop: ShopSettings;
  locale: "gu" | "en";
}) {
  const src = safeMapEmbedUrl(shop.mapEmbedUrl);
  if (!src) return null;
  const t = await getTranslations("Home");
  return (
    <iframe
      src={src}
      title={t("mapTitle", { shopName: shop.shopName[locale] })}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      className="aspect-[4/3] w-full rounded-2xl border-0 shadow-card md:aspect-[16/9]"
    />
  );
}
