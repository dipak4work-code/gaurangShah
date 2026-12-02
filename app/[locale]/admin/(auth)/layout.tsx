import { NextIntlClientProvider } from "next-intl";
import { StoreIcon } from "lucide-react";

import { ADMIN_CLIENT_NAMESPACES, pickMessages } from "@/i18n/client-messages";
import type { Metadata } from "next";
import { getMessages, getTranslations } from "next-intl/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Centered card layout for sign-in / password pages. */
export default async function AuthLayout({
  children,
}: LayoutProps<"/[locale]/admin">) {
  const t = await getTranslations("Admin.nav");
  const messages = pickMessages(await getMessages(), ADMIN_CLIENT_NAMESPACES);
  return (
    <NextIntlClientProvider messages={messages}>
      <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
        <div className="w-full max-w-sm space-y-6 rounded-2xl bg-card p-6 shadow-card">
          <div className="flex items-center gap-2 text-brand">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <StoreIcon aria-hidden className="size-5" />
            </span>
            <span className="text-lg font-bold">{t("title")}</span>
          </div>
          {children}
        </div>
      </main>
    </NextIntlClientProvider>
  );
}
