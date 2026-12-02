import type { CardProduct } from "./card-data";
import { ProductCard } from "./product-card";

/** 2 columns on mobile, 3 on tablet, 4 on desktop. */
export function ProductGrid({ products }: { products: CardProduct[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < 2} />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <ul
      aria-hidden
      className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4"
    >
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="space-y-2 rounded-2xl bg-card p-3 shadow-card">
          <div className="aspect-square animate-pulse rounded-xl bg-muted" />
          <div className="h-5 w-3/4 animate-pulse rounded bg-muted" />
          <div className="flex gap-1.5">
            <div className="h-11 w-14 animate-pulse rounded-xl bg-muted" />
            <div className="h-11 w-14 animate-pulse rounded-xl bg-muted" />
          </div>
          <div className="h-7 w-1/2 animate-pulse rounded bg-muted" />
        </li>
      ))}
    </ul>
  );
}
