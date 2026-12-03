import { Link } from "@/i18n/navigation";
import type { Category } from "@/lib/data/catalog";
import { pick } from "@/lib/i18n/localize";

import { CategoryIcon } from "./category-icon";

/** Icon + name tiles: 3 per row on mobile, up to 7 on desktop. */
export function CategoryGrid({
  categories,
  locale,
}: {
  categories: Category[];
  locale: string;
}) {
  return (
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
      {categories.map((c) => (
        <li key={c.id}>
          <Link
            href={`/categories/${c.slug}`}
            prefetch={false}
            className="flex h-full min-h-28 flex-col items-center justify-start gap-2 rounded-2xl bg-card p-3 text-center shadow-card transition-colors hover:bg-secondary"
          >
            <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-brand">
              <CategoryIcon icon={c.icon} className="size-7" />
            </span>
            <span className="text-sm leading-snug font-semibold">
              {pick(locale, c.nameEn, c.nameGu)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
