"use client";

import {
  ExternalLinkIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  type LucideIcon,
  MenuIcon,
  MessageSquareTextIcon,
  ZapIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { signOut } from "@/app/actions/auth";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { ADMIN_NAV } from "./nav-config";

const isActive = (pathname: string, href: string) =>
  href === "/admin"
    ? pathname === "/admin"
    : pathname === href || pathname.startsWith(`${href}/`);

export function SignOutButton({ className }: { className?: string }) {
  const t = useTranslations("Admin.nav");
  const locale = useLocale();
  return (
    <form action={signOut}>
      <input type="hidden" name="locale" value={locale} />
      <button
        type="submit"
        className={cn(
          "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 font-medium text-destructive hover:bg-destructive/10",
          className,
        )}
      >
        <LogOutIcon aria-hidden className="size-5" />
        {t("signOut")}
      </button>
    </form>
  );
}

/** Desktop sidebar (md+). */
export function AdminSidebar({ isOwner }: { isOwner: boolean }) {
  const t = useTranslations("Admin.nav");
  const pathname = usePathname();
  const locale = useLocale();
  return (
    <nav aria-label={t("label")} className="flex h-full flex-col gap-1 p-3">
      {ADMIN_NAV.filter((i) => isOwner || !i.ownerOnly).map(
        ({ key, href, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={key}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium",
                active
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-secondary",
              )}
            >
              <Icon aria-hidden className="size-5" />
              {t(key)}
            </Link>
          );
        },
      )}
      <div className="mt-auto space-y-1 border-t pt-3">
        <a
          href={`/${locale}`}
          target="_blank"
          rel="noopener"
          className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium hover:bg-secondary"
        >
          <ExternalLinkIcon aria-hidden className="size-5" />
          {t("openSite")}
        </a>
        <SignOutButton />
      </div>
    </nav>
  );
}

const TABS: {
  key: "dashboard" | "quickUpdate" | "enquiries" | "more";
  href: string;
  icon: LucideIcon;
}[] = [
  { key: "dashboard", href: "/admin", icon: LayoutDashboardIcon },
  { key: "quickUpdate", href: "/admin/quick-update", icon: ZapIcon },
  { key: "enquiries", href: "/admin/enquiries", icon: MessageSquareTextIcon },
  { key: "more", href: "/admin/more", icon: MenuIcon },
];

/** Mobile bottom tab bar: Dashboard, Quick Update, Enquiries, More. */
export function AdminTabBar() {
  const t = useTranslations("Admin.nav");
  const pathname = usePathname();
  const moreActive = !TABS.slice(0, 3).some((tab) =>
    isActive(pathname, tab.href),
  );
  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="flex h-(--spacing-bottom-nav) items-stretch gap-1 px-2 py-1.5">
        {TABS.map(({ key, href, icon: Icon }) => {
          const active = key === "more" ? moreActive : isActive(pathname, href);
          return (
            <li key={key} className="flex flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-sm font-medium",
                  active
                    ? "bg-secondary text-primary"
                    : "text-muted-foreground",
                )}
              >
                <Icon aria-hidden className="size-6" />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
