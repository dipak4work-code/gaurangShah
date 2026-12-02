"use client";

import { MessageCircleIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import { useListCount } from "@/lib/list/store";
import { cn } from "@/lib/utils";

import { isActivePath, NAV_ITEMS } from "./nav-items";

const itemClass =
  "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-sm font-medium";

/** Mobile-only bottom navigation: Home, Categories, Search, My List, WhatsApp. */
export function BottomNav({ waLink }: { waLink: string }) {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const listCount = useListCount();

  return (
    <nav
      aria-label={t("bottomLabel")}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto flex h-(--spacing-bottom-nav) max-w-lg items-stretch gap-1 px-2 py-1.5">
        {NAV_ITEMS.map(({ key, href, icon: Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <li key={key} className="flex flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                aria-label={
                  key === "myList"
                    ? t("myListCount", { count: listCount })
                    : undefined
                }
                className={cn(
                  itemClass,
                  active
                    ? "bg-secondary text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="relative">
                  <Icon aria-hidden className="size-6" />
                  {key === "myList" && listCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-5 rounded-full bg-saffron px-1 text-center text-xs leading-5 font-bold text-foreground">
                      {listCount}
                    </span>
                  )}
                </span>
                <span className="leading-tight">{t(key)}</span>
              </Link>
            </li>
          );
        })}
        <li className="flex flex-1">
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(itemClass, "text-whatsapp-ink")}
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-whatsapp">
              <MessageCircleIcon aria-hidden className="size-4.5" />
            </span>
            <span className="leading-tight">{t("whatsapp")}</span>
          </a>
        </li>
      </ul>
    </nav>
  );
}
