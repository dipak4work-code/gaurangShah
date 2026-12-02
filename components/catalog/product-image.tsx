import Image from "next/image";

import { cn } from "@/lib/utils";

import { CategoryIcon } from "./category-icon";

type Props = {
  src: string | null;
  alt: string;
  /** Category icon used for the placeholder until real photos are uploaded. */
  icon: string | null;
  sizes: string;
  priority?: boolean;
  className?: string;
};

/** Square (1:1) product image, or a neutral per-category placeholder. */
export function ProductImage({
  src,
  alt,
  icon,
  sizes,
  priority,
  className,
}: Props) {
  return (
    <div
      className={cn(
        "relative aspect-square w-full overflow-hidden rounded-xl bg-secondary",
        className,
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover"
        />
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="flex h-full w-full items-center justify-center bg-gradient-to-br from-secondary to-muted"
        >
          <CategoryIcon
            icon={icon}
            className="size-1/3 text-brand/40"
            strokeWidth={1.25}
          />
        </div>
      )}
    </div>
  );
}
