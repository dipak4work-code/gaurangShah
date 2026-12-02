import { NextIntlClientProvider } from "next-intl";
import { StoreIcon } from "lucide-react";

import { ADMIN_CLIENT_NAMESPACES, pickMessages } from "@/i18n/client-messages";
import type { Metadata } from "next";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AdminSidebar, AdminTabBar } from "@/components/admin/admin-nav";
import { ReminderPopup } from "@/components/admin/reminder-popup";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { remindersForPopup, todayIST } from "@/lib/admin/reminders";
import { requireAdmin } from "@/lib/auth/admin";
import { getReminders } from "@/lib/data/admin-ops";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Admin" },
  robots: { index: false, follow: false },
};

/** Auth gate + shell. Everything below reads cookies, so it renders per request. */
async function AdminShell({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const admin = await requireAdmin(locale);
  const t = await getTranslations("Admin");
  const isOwner = admin.role === "owner";
  const messages = pickMessages(await getMessages(), ADMIN_CLIENT_NAMESPACES);
  // Payment reminder popup: owner only, overdue or due within 3 days.
  const today = todayIST();
  const due = isOwner ? remindersForPopup(await getReminders(), today) : [];

  return (
    <NextIntlClientProvider messages={messages}>
      <div className="min-h-dvh bg-background md:grid md:grid-cols-[15rem_1fr]">
        <aside className="sticky top-0 hidden h-dvh border-r bg-card md:block">
          <div className="flex h-16 items-center gap-2 border-b px-4 font-bold text-brand">
            <StoreIcon aria-hidden className="size-6" />
            {t("nav.title")}
          </div>
          <AdminSidebar isOwner={isOwner} />
        </aside>

        <div className="min-w-0 pb-[calc(var(--spacing-bottom-nav)+env(safe-area-inset-bottom))] md:pb-0">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b bg-card px-4 md:hidden">
            <Link
              href="/admin"
              className="flex min-h-11 items-center gap-2 font-bold text-brand"
            >
              <StoreIcon aria-hidden className="size-5" />
              {t("nav.title")}
            </Link>
            <span className="truncate text-sm text-muted-foreground">
              {admin.displayName}
            </span>
          </header>
          <main id="main" className="mx-auto max-w-5xl px-4 py-5 md:px-6">
            {children}
          </main>
        </div>
        <AdminTabBar />
        {due.length > 0 && (
          <ReminderPopup
            sessionId={admin.sessionId}
            today={today}
            reminders={due.map(({ id, title, amount, dueDate }) => ({
              id,
              title,
              amount,
              dueDate,
            }))}
          />
        )}
      </div>
    </NextIntlClientProvider>
  );
}

function ShellSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6" aria-busy>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-28 w-full rounded-2xl" />
      <Skeleton className="h-28 w-full rounded-2xl" />
    </div>
  );
}

export default function AdminPanelLayout({
  children,
}: LayoutProps<"/[locale]/admin">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
