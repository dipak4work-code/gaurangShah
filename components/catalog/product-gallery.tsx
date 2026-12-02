"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { ProductImage } from "./product-image";

const SIZES = "(min-width: 768px) 45vw, 100vw";

/** Swipeable image gallery (CSS scroll-snap) with tappable position dots. */
export function ProductGallery({
  images,
  name,
  icon,
}: {
  images: string[];
  name: string;
  icon: string | null;
}) {
  const t = useTranslations("Catalog");
  const trackRef = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);

  if (images.length <= 1) {
    return (
      <ProductImage
        src={images[0] ?? null}
        alt={t("photoOf", { name })}
        icon={icon}
        sizes={SIZES}
        priority
      />
    );
  }

  function goTo(i: number) {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({ left: i * track.clientWidth, behavior: "smooth" });
  }

  return (
    <section aria-label={t("photosLabel")} aria-roledescription="carousel">
      <ul
        ref={trackRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto rounded-xl"
      >
        {images.map((src, i) => (
          <li
            key={src}
            className="w-full shrink-0 snap-center"
            aria-roledescription="slide"
            aria-label={t("photoN", { n: i + 1, total: images.length })}
          >
            <ProductImage
              src={src}
              alt={`${t("photoOf", { name })} (${i + 1}/${images.length})`}
              icon={icon}
              sizes={SIZES}
              priority={i === 0}
              className="rounded-none"
            />
          </li>
        ))}
      </ul>
      <div className="mt-2 flex justify-center gap-1">
        {images.map((src, i) => (
          <button
            key={src}
            type="button"
            onClick={() => goTo(i)}
            aria-label={t("photoN", { n: i + 1, total: images.length })}
            aria-current={i === index}
            className="flex size-11 items-center justify-center"
          >
            <span
              className={cn(
                "block size-2.5 rounded-full transition-colors",
                i === index ? "bg-primary" : "bg-input",
              )}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
