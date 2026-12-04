import { SearchIcon, StoreIcon } from "lucide-react";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Link } from "@/i18n/navigation";
import { getShopSettings } from "@/lib/data/shop-settings";

import { DesktopNav } from "./desktop-nav";
import { LanguageSwitcher } from "./language-switcher";

/** Sticky header: shop name, (desktop) nav links, language switch, search. */
export async function TopBar() {
  const locale = await getLocale();
  const t = await getTranslations("Nav");
  const { shopName, logoUrl } = await getShopSettings();

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-card/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link
          href="/"
          className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl"
        >
          {logoUrl ? (
            <Image
              src={logoUrl}
              alt=""
              width={40}
              height={40}
              priority
              className="size-10 shrink-0 rounded-xl object-contain"
            />
          ) : (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <StoreIcon aria-hidden className="size-5" />
            </span>
          )}
          {/* Long names wrap to two lines on phones instead of being cut off. */}
          <span className="line-clamp-2 text-base leading-tight font-bold text-brand sm:text-lg">
            {shopName[locale]}
          </span>
        </Link>

        <Suspense>
          <DesktopNav />
        </Suspense>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Suspense fallback={<span className="block h-11 w-24" />}>
            <LanguageSwitcher />
          </Suspense>
          <Link
            href="/search"
            aria-label={t("searchProducts")}
            className="flex size-11 items-center justify-center rounded-xl text-foreground hover:bg-secondary"
          >
            <SearchIcon aria-hidden className="size-6" />
          </Link>
        </div>
      </div>
    </header>
  );
}
