import { ExternalLinkIcon } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { ImageManager } from "@/components/admin/image-manager";
import { ProductEditor } from "@/components/admin/product-editor";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { getAdminCategories, getAdminProduct } from "@/lib/data/admin";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.products");
  return { title: t("editTitle") };
}

export default async function EditProductPage({
  params,
}: PageProps<"/[locale]/admin/products/[id]">) {
  const { id } = await params;
  const locale = await getLocale();
  const admin = await requireAdmin(locale);
  const [t, tc, product, categories] = await Promise.all([
    getTranslations("Admin.products"),
    getTranslations("Admin.common"),
    getAdminProduct(id),
    getAdminCategories(),
  ]);
  if (!product) notFound();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/admin/products"
          className="inline-flex min-h-11 items-center text-brand underline-offset-4 hover:underline"
        >
          ← {tc("back")}
        </Link>
        {product.isActive && (
          <a
            href={`/${locale}/products/${product.slug}`}
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-11 items-center gap-1.5 text-brand underline-offset-4 hover:underline"
          >
            {tc("viewOnSite")}
            <ExternalLinkIcon aria-hidden className="size-4" />
          </a>
        )}
      </div>
      <h1 className="text-2xl font-bold">
        {t("editTitle")}: {product.nameEn}
      </h1>
      <ImageManager productId={product.id} images={product.images} />
      <ProductEditor
        key={product.updatedAt}
        product={product}
        categories={categories}
        isOwner={admin.role === "owner"}
      />
    </div>
  );
}
