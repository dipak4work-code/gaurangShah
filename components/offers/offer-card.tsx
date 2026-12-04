import { CalendarIcon, TagIcon } from "lucide-react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { Category, Product } from "@/lib/data/catalog";
import type { Offer } from "@/lib/data/offers";
import { formatDate } from "@/lib/format";
import { pick } from "@/lib/i18n/localize";
import { cn } from "@/lib/utils";

/** Where an offer banner links to (product/category), or null. */
export function offerHref(
  offer: Offer,
  products: Product[],
  categories: Category[],
): string | null {
  if (offer.linkType === "product") {
    const p = products.find((x) => x.id === offer.linkId);
    return p ? `/products/${p.slug}` : null;
  }
  if (offer.linkType === "category") {
    const c = categories.find((x) => x.id === offer.linkId);
    return c ? `/categories/${c.slug}` : null;
  }
  return null;
}

export async function OfferCard({
  offer,
  href,
  locale,
  priority = false,
  className,
}: {
  offer: Offer;
  href: string | null;
  locale: string;
  priority?: boolean;
  className?: string;
}) {
  const t = await getTranslations("Offers");
  const title = pick(locale, offer.titleEn, offer.titleGu);

  // The image is shown at its natural proportions (no cropping) so the whole banner
  // artwork stays visible; 1200x600 only reserves space until it loads.
  const body = (
    <>
      {offer.imageUrl ? (
        <Image
          src={offer.imageUrl}
          alt=""
          width={1200}
          height={600}
          sizes="(min-width: 768px) 50vw, 90vw"
          priority={priority}
          className="h-auto w-full"
        />
      ) : (
        <div className="flex aspect-[3/1] w-full items-center justify-center bg-gradient-to-br from-saffron to-[#f3c55a]">
          <TagIcon aria-hidden className="size-12 text-foreground/70" />
        </div>
      )}
      <div className="space-y-1 p-4">
        <p className="text-lg leading-snug font-bold">{title}</p>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <CalendarIcon aria-hidden className="size-4" />
          {t("validTill", { date: formatDate(offer.endDate, locale) })}
        </p>
        {href && <p className="pt-1 font-semibold text-brand">{t("view")} →</p>}
      </div>
    </>
  );

  const classes = cn(
    "block overflow-hidden rounded-2xl border-2 border-saffron/60 bg-card shadow-card",
    className,
  );
  return href ? (
    <Link
      href={href}
      prefetch={false}
      className={cn(classes, "transition-colors hover:border-saffron")}
    >
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}
