"use client";

import imageCompression from "browser-image-compression";
import {
  ImagePlusIcon,
  PencilIcon,
  PlusIcon,
  TagIcon,
  Trash2Icon,
} from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";

import {
  deleteOffer,
  saveOffer,
  setOfferActive,
} from "@/app/actions/admin-ops";
import { FormAlert } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useRouter } from "@/i18n/navigation";
import { todayIST } from "@/lib/admin/reminders";
import type { AdminOffer } from "@/lib/data/admin-ops";
import { formatDate } from "@/lib/format";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

import { ConfirmDialog } from "./confirm-dialog";

type Option = { id: string; name: string };
type Draft = {
  id?: string;
  titleEn: string;
  titleGu: string;
  imagePath: string | null;
  imagePreview: string | null;
  linkType: "none" | "product" | "category";
  linkId: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
};

function offerStatus(o: AdminOffer, today: string) {
  if (!o.isActive) return "statusOff" as const;
  if (o.startDate > today) return "statusScheduled" as const;
  if (o.endDate < today) return "statusEnded" as const;
  return "statusLive" as const;
}

const STATUS_STYLE = {
  statusLive: "bg-secondary text-brand",
  statusScheduled: "bg-saffron/25 text-foreground",
  statusEnded: "bg-muted text-muted-foreground",
  statusOff: "bg-muted text-muted-foreground",
};

export function OfferManager({
  offers,
  products,
  categories,
}: {
  offers: AdminOffer[];
  products: Option[];
  categories: Option[];
}) {
  const t = useTranslations("Admin.offers");
  const tc = useTranslations("Admin.common");
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const uploadedThisSession = useRef<string[]>([]);
  const today = todayIST();

  function startNew() {
    const end = new Date(Date.now() + 14 * 86_400_000).toLocaleDateString(
      "en-CA",
      { timeZone: "Asia/Kolkata" },
    );
    setError(null);
    setDraft({
      titleEn: "",
      titleGu: "",
      imagePath: null,
      imagePreview: null,
      linkType: "none",
      linkId: "",
      startDate: today,
      endDate: end,
      isActive: true,
    });
  }

  function edit(o: AdminOffer) {
    setError(null);
    setDraft({
      id: o.id,
      titleEn: o.titleEn,
      titleGu: o.titleGu ?? "",
      imagePath: o.imagePath,
      imagePreview: o.imageUrl,
      linkType: o.linkType,
      linkId: o.linkId ?? "",
      startDate: o.startDate,
      endDate: o.endDate,
      isActive: o.isActive,
    });
  }

  async function cancel() {
    // Remove banners uploaded for a form that was never saved.
    const orphans = uploadedThisSession.current;
    uploadedThisSession.current = [];
    if (orphans.length)
      await createBrowserSupabase().storage.from("offers").remove(orphans);
    setDraft(null);
  }

  async function upload(file: File) {
    if (!draft) return;
    setUploading(true);
    try {
      const blob = await imageCompression(file, {
        maxSizeMB: 0.25,
        maxWidthOrHeight: 1600,
        fileType: "image/webp",
        useWebWorker: true,
      });
      const path = `offers/${crypto.randomUUID()}.webp`;
      const { error: upErr } = await createBrowserSupabase()
        .storage.from("offers")
        .upload(path, blob, {
          contentType: "image/webp",
          cacheControl: "31536000",
        });
      if (upErr) throw upErr;
      uploadedThisSession.current.push(path);
      setDraft({
        ...draft,
        imagePath: path,
        imagePreview: URL.createObjectURL(blob),
      });
    } catch (err) {
      console.error(err);
      toast.error(tc("error"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const res = await saveOffer({
        id: draft.id,
        titleEn: draft.titleEn,
        titleGu: draft.titleGu,
        imagePath: draft.imagePath,
        linkType: draft.linkType,
        linkId: draft.linkType === "none" ? null : draft.linkId || null,
        startDate: draft.startDate,
        endDate: draft.endDate,
        isActive: draft.isActive,
      });
      if (!res.ok) {
        const f = res.fieldErrors ?? {};
        setError(
          f.endDate === "endBeforeStart"
            ? t("endBeforeStart")
            : f.linkId === "pickTarget"
              ? t("pickTarget")
              : f.titleEn
                ? `${t("titleEn")}: ${tc("required")}`
                : tc("error"),
        );
        return;
      }
      uploadedThisSession.current = [];
      toast.success(t("saved"));
      setDraft(null);
      router.refresh();
    } catch {
      setError(tc("offline"));
    } finally {
      setBusy(false);
    }
  }

  const field =
    "h-11 w-full rounded-xl border border-input bg-card px-3 text-base";
  const targets = draft?.linkType === "product" ? products : categories;

  return (
    <div className="space-y-4">
      {draft ? (
        <form
          onSubmit={submit}
          className="grid gap-3 rounded-2xl bg-card p-4 shadow-card sm:grid-cols-2"
        >
          <h2 className="text-lg font-bold sm:col-span-2">
            {draft.id ? t("edit") : t("new")}
          </h2>
          <div className="space-y-1.5">
            <Label htmlFor="o-title-en" className="font-semibold">
              {t("titleEn")}
            </Label>
            <Input
              id="o-title-en"
              value={draft.titleEn}
              onChange={(e) => setDraft({ ...draft, titleEn: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="o-title-gu" className="font-semibold">
              {t("titleGu")}
            </Label>
            <Input
              id="o-title-gu"
              lang="gu"
              value={draft.titleGu}
              onChange={(e) => setDraft({ ...draft, titleGu: e.target.value })}
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <p className="text-sm font-semibold">{t("image")}</p>
            {draft.imagePreview ? (
              <div className="relative aspect-[2/1] w-full max-w-md overflow-hidden rounded-xl bg-secondary">
                {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
                <img
                  src={draft.imagePreview}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
            ) : null}
            <p className="text-sm text-muted-foreground">{t("imageHint")}</p>
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="sr-only"
                id="offer-image"
                onChange={(e) =>
                  e.target.files?.[0] && upload(e.target.files[0])
                }
              />
              <Button
                type="button"
                variant="outline"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                <ImagePlusIcon aria-hidden data-icon="inline-start" />
                {uploading ? tc("saving") : t("chooseImage")}
              </Button>
              {draft.imagePath && (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() =>
                    setDraft({ ...draft, imagePath: null, imagePreview: null })
                  }
                >
                  {t("removeImage")}
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="o-link-type" className="font-semibold">
              {t("linkType")}
            </Label>
            <select
              id="o-link-type"
              className={field}
              value={draft.linkType}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  linkType: e.target.value as Draft["linkType"],
                  linkId: "",
                })
              }
            >
              <option value="none">{t("linkNone")}</option>
              <option value="product">{t("linkProduct")}</option>
              <option value="category">{t("linkCategory")}</option>
            </select>
          </div>
          {draft.linkType !== "none" && (
            <div className="space-y-1.5">
              <Label htmlFor="o-link-id" className="font-semibold">
                {t("linkTarget")}
              </Label>
              <select
                id="o-link-id"
                className={field}
                value={draft.linkId}
                onChange={(e) => setDraft({ ...draft, linkId: e.target.value })}
              >
                <option value="">—</option>
                {targets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="o-start" className="font-semibold">
              {t("startDate")}
            </Label>
            <input
              id="o-start"
              type="date"
              className={field}
              value={draft.startDate}
              onChange={(e) =>
                setDraft({ ...draft, startDate: e.target.value })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="o-end" className="font-semibold">
              {t("endDate")}
            </Label>
            <input
              id="o-end"
              type="date"
              className={field}
              value={draft.endDate}
              min={draft.startDate}
              onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
            />
          </div>
          <p className="text-sm text-muted-foreground sm:col-span-2">
            {t("dateHint")}
          </p>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 font-medium sm:col-span-2">
            <Switch
              checked={draft.isActive}
              onCheckedChange={(v) => setDraft({ ...draft, isActive: v })}
            />
            {t("active")}
          </label>

          <div className="sm:col-span-2">
            <FormAlert message={error} />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" size="lg" disabled={busy || uploading}>
              {busy ? tc("saving") : tc("save")}
            </Button>
            <Button type="button" size="lg" variant="outline" onClick={cancel}>
              {tc("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <Button size="lg" onClick={startNew}>
          <PlusIcon aria-hidden data-icon="inline-start" />
          {t("add")}
        </Button>
      )}

      {offers.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center shadow-card">
          {t("empty")}
        </p>
      ) : (
        <ul className="space-y-2">
          {offers.map((o) => {
            const status = offerStatus(o, today);
            return (
              <li
                key={o.id}
                // Phones: image + title on one row, status + controls below.
                className="grid grid-cols-[6rem_1fr] items-center gap-3 rounded-2xl bg-card p-3 shadow-card sm:flex"
              >
                <span className="relative flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-saffron/30">
                  {o.imageUrl ? (
                    <Image
                      src={o.imageUrl}
                      alt=""
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  ) : (
                    <TagIcon aria-hidden className="size-6" />
                  )}
                </span>
                <span className="min-w-0 sm:flex-1">
                  <span className="block font-semibold">{o.titleEn}</span>
                  <span className="block text-sm text-muted-foreground">
                    {t("dates", {
                      start: formatDate(o.startDate, "en"),
                      end: formatDate(o.endDate, "en"),
                    })}
                  </span>
                </span>
                <div className="col-span-2 flex items-center justify-between gap-2 sm:justify-end">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-sm font-semibold",
                      STATUS_STYLE[status],
                    )}
                  >
                    {t(status)}
                  </span>
                  <div className="flex items-center">
                    <Switch
                      checked={o.isActive}
                      aria-label={`${t("active")}: ${o.titleEn}`}
                      onCheckedChange={async (v) => {
                        const res = await setOfferActive(o.id, v).catch(
                          () => null,
                        );
                        if (!res?.ok) toast.error(tc("error"));
                        router.refresh();
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`${tc("edit")}: ${o.titleEn}`}
                      onClick={() => edit(o)}
                    >
                      <PencilIcon aria-hidden />
                    </Button>
                    <ConfirmDialog
                      title={t("deleteConfirm", { title: o.titleEn })}
                      confirmLabel={tc("delete")}
                      onConfirm={async () => {
                        const res = await deleteOffer(o.id);
                        if (!res.ok) {
                          toast.error(tc("error"));
                          return;
                        }
                        toast.success(t("deleted"));
                        router.refresh();
                      }}
                      trigger={(open) => (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          aria-label={`${tc("delete")}: ${o.titleEn}`}
                          onClick={open}
                        >
                          <Trash2Icon aria-hidden />
                        </Button>
                      )}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
