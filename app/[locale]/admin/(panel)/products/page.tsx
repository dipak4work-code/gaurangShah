import { PlusIcon, StarIcon } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations } from "next-intl/server";

import { CategoryIcon } from "@/components/catalog/category-icon";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getAdminCategories, getAdminProducts } from "@/lib/data/admin";
import { formatPrice } from "@/lib/format";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.products");
  return { title: t("title") };
}

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";

export default async function AdminProductsPage({
  searchParams,
}: PageProps<"/[locale]/admin/products">) {
  const sp = await searchParams;
  const q = one(sp.q).trim().toLowerCase();
  const category = one(sp.category);
  const status = one(sp.status);
  const [t, tc, products, categories] = await Promise.all([
    getTranslations("Admin.products"),
    getTranslations("Admin.common"),
    getAdminProducts(),
    getAdminCategories(),
  ]);

  const filtered = products.filter(
    (p) =>
      (!q ||
        [p.nameEn, p.nameGu ?? "", p.brand ?? ""].some((s) =>
          s.toLowerCase().includes(q),
        )) &&
      (!category || p.categoryId === category) &&
      (status === "active"
        ? p.isActive
        : status === "hidden"
          ? !p.isActive
          : true),
  );
  const catById = new Map(categories.map((c) => [c.id, c]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <Button asChild size="lg">
          <Link href="/admin/products/new">
            <PlusIcon aria-hidden data-icon="inline-start" />
            {t("add")}
          </Link>
        </Button>
      </div>

      <form
        method="get"
        className="grid gap-2 rounded-2xl bg-card p-3 shadow-card sm:grid-cols-[1fr_auto_auto_auto]"
      >
        <label className="sr-only" htmlFor="pq">
          {t("search")}
        </label>
        <input
          id="pq"
          name="q"
          type="search"
          defaultValue={q}
          placeholder={t("search")}
          className="h-11 rounded-xl border border-input bg-background px-3 text-base"
        />
        <label className="sr-only" htmlFor="pc">
          {t("category")}
        </label>
        <select
          id="pc"
          name="category"
          defaultValue={category}
          className="h-11 rounded-xl border border-input bg-background px-3 text-base"
        >
          <option value="">{t("allCategories")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nameEn}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="ps">
          {t("status")}
        </label>
        <select
          id="ps"
          name="status"
          defaultValue={status}
          className="h-11 rounded-xl border border-input bg-background px-3 text-base"
        >
          <option value="">{t("all")}</option>
          <option value="active">{tc("active")}</option>
          <option value="hidden">{tc("hidden")}</option>
        </select>
        <Button type="submit" variant="outline">
          {tc("search")}
        </Button>
      </form>

      <p className="text-sm text-muted-foreground" role="status">
        {t("count", { count: filtered.length })}
      </p>

      {filtered.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center shadow-card">
          {tc("noResults")}
        </p>
      ) : (
        <ul className="space-y-2">
          {filtered.map((p) => {
            const cat = catById.get(p.categoryId);
            const prices = p.variants.map((v) => v.price);
            return (
              <li key={p.id}>
                <Link
                  href={`/admin/products/${p.id}`}
                  className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-card hover:bg-secondary"
                >
                  <span className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary">
                    {p.images[0] ? (
                      <Image
                        src={p.images[0].url}
                        alt=""
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    ) : (
                      <CategoryIcon
                        icon={cat?.icon ?? null}
                        className="size-6 text-brand/50"
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <span className="truncate">{p.nameEn}</span>
                      {p.isFeatured && (
                        <StarIcon
                          aria-label={t("featured")}
                          className="size-4 shrink-0 fill-saffron text-saffron"
                        />
                      )}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {[cat?.nameEn, p.brand].filter(Boolean).join(" · ")}
                    </span>
                    <span className="block text-sm">
                      {prices.length
                        ? `${p.variants.length} × · ${formatPrice(Math.min(...prices), "en")}–${formatPrice(Math.max(...prices), "en")}`
                        : t("noVariants")}
                    </span>
                  </span>
                  {!p.isActive && (
                    <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-sm text-muted-foreground">
                      {tc("hidden")}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
