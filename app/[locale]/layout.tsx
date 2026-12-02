import type { Metadata, Viewport } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { Noto_Sans_Gujarati } from "next/font/google";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";

import { Toaster } from "@/components/ui/sonner";
import { pickMessages, PUBLIC_CLIENT_NAMESPACES } from "@/i18n/client-messages";
import { routing } from "@/i18n/routing";
import { getShopSettings } from "@/lib/data/shop-settings";
import { siteBase } from "@/lib/seo";

import "../globals.css";

// Inter, basic Latin only (self-hosted). Its Google "latin-ext" file also
// claims the ₹ sign, which made every page with a price download an extra
// 84 KB font; ₹ now comes from Noto Sans Gujarati, which is loaded anyway.
const inter = localFont({
  src: "../../assets/fonts/Inter-Latin-Variable.woff2",
  variable: "--font-inter",
  display: "swap",
  weight: "400 700",
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

const gujarati = Noto_Sans_Gujarati({
  subsets: ["gujarati"],
  variable: "--font-gujarati",
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: "#1F6F43",
  // Lets the bottom nav sit above the iPhone/Android gesture bar.
  viewportFit: "cover",
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations("Metadata");
  const { shopName } = await getShopSettings();

  return {
    metadataBase: new URL(siteBase()),
    title: { default: shopName[locale], template: `%s | ${shopName[locale]}` },
    description: t("description"),
    applicationName: shopName[locale],
    formatDetection: { telephone: true },
  };
}

export default async function LocaleLayout({
  children,
}: LayoutProps<"/[locale]">) {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  // Only the strings client components need are sent to the browser.
  const messages = pickMessages(await getMessages(), PUBLIC_CLIENT_NAMESPACES);

  return (
    <html lang={locale} className={`${inter.variable} ${gujarati.variable}`}>
      <body className="min-h-dvh">
        <NextIntlClientProvider messages={messages}>
          {children}
          <Toaster />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
