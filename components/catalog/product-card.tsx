"use client";

import { useLocale } from "next-intl";
import { useState } from "react";

import { ItemActions } from "@/components/list/item-actions";
import { Link } from "@/i18n/navigation";
import { formatPrice } from "@/lib/format";

import type { CardProduct } from "./card-data";
import { ProductImage } from "./product-image";
import { StockBadge } from "./stock-badge";
import { VariantChips } from "./variant-chips";

const IMAGE_SIZES = "(min-width: 1024px) 22vw, (min-width: 768px) 30vw, 48vw";

/**
 * Product card: image, name, brand, size chips, price of the selected size
 * and stock, then quantity stepper, "Add to list" and "Enquire".
 */
export function ProductCard({
  product,
  priority = false,
}: {
  product: CardProduct;
  priority?: boolean;
}) {
  const locale = useLocale();
  const initial =
    product.variants.find((v) => v.inStock) ?? product.variants[0];
  const [selectedId, setSelectedId] = useState(initial.id);
  const selected = product.variants.find((v) => v.id === selectedId) ?? initial;
  const href = `/products/${product.slug}`;

  return (
    <article className="relative flex h-full flex-col gap-2 rounded-2xl bg-card p-2.5 shadow-card sm:p-3">
      <Link
        href={href}
        prefetch={false}
        tabIndex={-1}
        aria-hidden
        className="block"
      >
        <ProductImage
          src={product.imageUrl}
          alt=""
          icon={product.icon}
          sizes={IMAGE_SIZES}
          priority={priority}
        />
      </Link>

      <div className="flex flex-1 flex-col gap-2">
        <h3 className="leading-snug font-semibold">
          <Link
            href={href}
            prefetch={false}
            className="line-clamp-2 rounded-md underline-offset-4 hover:underline"
          >
            {product.name}
          </Link>
        </h3>
        {product.brand && (
          <p className="-mt-1 text-sm text-muted-foreground">{product.brand}</p>
        )}

        <VariantChips
          variants={product.variants}
          selectedId={selected.id}
          onSelect={setSelectedId}
          name={product.name}
        />

        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-2 gap-y-1 pt-1">
          <p className="text-xl font-bold" aria-live="polite">
            {formatPrice(selected.price, locale)}
            <span className="sr-only"> / {selected.label}</span>
          </p>
          <StockBadge inStock={selected.inStock} />
        </div>
        <ItemActions product={product} variant={selected} compact />
      </div>
    </article>
  );
}
