"use client";

import imageCompression from "browser-image-compression";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ImagePlusIcon,
  Trash2Icon,
} from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";

import {
  addProductImages,
  deleteProductImage,
  reorderProductImages,
} from "@/app/actions/admin-catalog";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import type { AdminImage } from "@/lib/data/admin";
import { createBrowserSupabase } from "@/lib/supabase/browser";

import { ConfirmDialog } from "./confirm-dialog";

/** Resize to max 1200px, convert to WebP, target < 200 KB (spec). */
async function compress(file: File): Promise<Blob> {
  return imageCompression(file, {
    maxSizeMB: 0.2,
    maxWidthOrHeight: 1200,
    fileType: "image/webp",
    initialQuality: 0.8,
    useWebWorker: true,
  });
}

export function ImageManager({
  productId,
  images,
}: {
  productId: string;
  images: AdminImage[];
}) {
  const t = useTranslations("Admin.products");
  const tc = useTranslations("Admin.common");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [order, setOrder] = useState(images);
  const [progress, setProgress] = useState<{ n: number; total: number } | null>(
    null,
  );

  // Keep local order in sync after a server refresh.
  const [seen, setSeen] = useState(images);
  if (seen !== images) {
    setSeen(images);
    setOrder(images);
  }

  async function upload(files: FileList) {
    const list = [...files]
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, 10);
    if (!list.length) return;
    const supabase = createBrowserSupabase();
    const paths: string[] = [];
    for (const [i, file] of list.entries()) {
      setProgress({ n: i + 1, total: list.length });
      try {
        const blob = await compress(file);
        const path = `${productId}/${crypto.randomUUID()}.webp`;
        const { error } = await supabase.storage
          .from("products")
          .upload(path, blob, {
            contentType: "image/webp",
            cacheControl: "31536000",
            upsert: false,
          });
        if (error) throw error;
        paths.push(path);
      } catch (err) {
        console.error(err);
        toast.error(t("uploadFailed", { name: file.name }));
      }
    }
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
    if (!paths.length) return;
    const res = await addProductImages(productId, paths);
    if (!res.ok) toast.error(tc("error"));
    router.refresh();
  }

  async function move(index: number, dir: -1 | 1) {
    const next = [...order];
    const [item] = next.splice(index, 1);
    next.splice(index + dir, 0, item);
    const before = order;
    setOrder(next);
    const res = await reorderProductImages(
      productId,
      next.map((i) => i.id),
    );
    if (!res.ok) {
      setOrder(before);
      toast.error(tc("error"));
    }
  }

  return (
    <section
      aria-labelledby="images-heading"
      className="space-y-3 rounded-2xl bg-card p-4 shadow-card"
    >
      <div>
        <h2 id="images-heading" className="text-lg font-bold">
          {t("images")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("imagesHint")}</p>
      </div>

      <p className="text-sm font-medium" role="status">
        {progress
          ? t("uploading", progress)
          : t("photosCount", { count: order.length })}
      </p>

      {order.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {order.map((img, i) => (
            <li key={img.id} className="space-y-1">
              <div className="relative aspect-square overflow-hidden rounded-xl bg-secondary">
                <Image
                  src={img.url}
                  alt={t("imageAlt", { n: i + 1 })}
                  fill
                  sizes="200px"
                  className="object-cover"
                />
              </div>
              <div className="flex justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("moveLeft")}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  <ArrowLeftIcon aria-hidden />
                </Button>
                <ConfirmDialog
                  title={t("deleteImage")}
                  confirmLabel={tc("delete")}
                  onConfirm={async () => {
                    const res = await deleteProductImage(img.id);
                    if (!res.ok) toast.error(tc("error"));
                    router.refresh();
                  }}
                  trigger={(open) => (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      aria-label={t("deleteImage")}
                      onClick={open}
                    >
                      <Trash2Icon aria-hidden />
                    </Button>
                  )}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("moveRight")}
                  disabled={i === order.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowRightIcon aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        id="image-upload"
        onChange={(e) => e.target.files && upload(e.target.files)}
      />
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={!!progress}
        onClick={() => inputRef.current?.click()}
      >
        <ImagePlusIcon aria-hidden data-icon="inline-start" />
        {t("upload")}
      </Button>
    </section>
  );
}
