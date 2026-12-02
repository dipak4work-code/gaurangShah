import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { LazyEnquirySheet } from "@/components/enquiry/lazy-enquiry-sheet";
import { BottomNav } from "@/components/layout/bottom-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import { TopBar } from "@/components/layout/top-bar";
import { WhatsAppFab } from "@/components/layout/whatsapp-fab";
import { ListHydrator } from "@/components/list/list-hydrator";
import { getShopSettings } from "@/lib/data/shop-settings";
import { buildWaLink } from "@/lib/whatsapp";

export default async function PublicLayout({
  children,
}: LayoutProps<"/[locale]">) {
  const t = await getTranslations("Common");
  const shop = await getShopSettings();
  const waLink = buildWaLink(shop.whatsappNumber);

  return (
    // Bottom padding keeps the footer clear of the fixed mobile bottom nav.
    <div className="flex min-h-dvh flex-col pb-[calc(var(--spacing-bottom-nav)+env(safe-area-inset-bottom))] md:pb-0">
      <a
        href="#main"
        className="sr-only z-50 rounded-xl bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t("skipToContent")}
      </a>
      <TopBar />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      {/* Reads the URL (active tab): Suspense keeps generic route shells valid. */}
      <Suspense>
        <BottomNav waLink={waLink} />
      </Suspense>
      <WhatsAppFab waLink={waLink} />
      <ListHydrator />
      <LazyEnquirySheet />
    </div>
  );
}
