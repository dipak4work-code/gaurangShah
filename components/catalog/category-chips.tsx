import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { Category } from "@/lib/data/catalog";
import { pick } from "@/lib/i18n/localize";
import { cn } from "@/lib/utils";

/** Sticky, horizontally scrolling category chips ("All" + each category). */
export async function CategoryChips({
  categories,
  activeSlug,
  locale,
}: {
  categories: Category[];
  activeSlug: string | null;
  locale: string;
}) {
  const t = await getTranslations("Catalog");
  const items = [
    {
      key: "all",
      href: "/products",
      label: t("all"),
      active: activeSlug === null,
    },
    ...categories.map((c) => ({
      key: c.slug,
      href: `/categories/${c.slug}`,
      label: pick(locale, c.nameEn, c.nameGu),
      active: c.slug === activeSlug,
    })),
  ];

  return (
    <nav
      aria-label={t("categoryLabel")}
      className="sticky top-16 z-30 -mx-4 border-b bg-background px-4 py-2"
    >
      <ul className="flex [scrollbar-width:thin] gap-2 overflow-x-auto pb-1">
        {items.map((item) => (
          <li key={item.key} className="shrink-0">
            <Link
              href={item.href}
              prefetch={false}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "flex h-11 items-center rounded-full border px-4 text-sm font-semibold whitespace-nowrap",
                item.active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:border-primary",
              )}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
