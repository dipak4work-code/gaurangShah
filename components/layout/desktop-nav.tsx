"use client";

import { useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import { useListCount } from "@/lib/list/store";
import { cn } from "@/lib/utils";

import { isActivePath } from "./nav-items";

const LINKS = [
  { key: "home", href: "/" },
  { key: "categories", href: "/categories" },
  { key: "offers", href: "/offers" },
  { key: "myList", href: "/list" },
  { key: "contact", href: "/contact" },
] as const;

/** Header links for tablet/desktop; on mobile the bottom nav takes over. */
export function DesktopNav() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const listCount = useListCount();

  return (
    <nav aria-label={t("mainLabel")} className="ml-4 hidden md:block">
      <ul className="flex items-center gap-1">
        {LINKS.map(({ key, href }) => {
          const active = isActivePath(pathname, href);
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center rounded-xl px-3 font-medium",
                  active
                    ? "bg-secondary text-primary"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                {t(key)}
                {key === "myList" && listCount > 0 && (
                  <span className="ml-1.5 min-w-6 rounded-full bg-saffron px-1.5 text-center text-sm leading-6 font-bold text-foreground">
                    <span className="sr-only">(</span>
                    {listCount}
                    <span className="sr-only">)</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
