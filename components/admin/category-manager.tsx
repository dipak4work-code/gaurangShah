"use client";

import {
  ArrowDownIcon,
  ArrowUpIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import {
  deleteCategory,
  reorderCategories,
  saveCategory,
  setCategoryActive,
} from "@/app/actions/admin-catalog";
import {
  CATEGORY_ICONS,
  CategoryIcon,
} from "@/components/catalog/category-icon";
import { FormAlert } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useRouter } from "@/i18n/navigation";
import { slugify } from "@/lib/catalog/csv";
import type { AdminCategory } from "@/lib/data/admin";

import { ConfirmDialog } from "./confirm-dialog";

type Draft = {
  id?: string;
  nameEn: string;
  nameGu: string;
  slug: string;
  icon: string;
};
const EMPTY: Draft = { nameEn: "", nameGu: "", slug: "", icon: "package" };

export function CategoryManager({
  categories,
  isOwner,
}: {
  categories: AdminCategory[];
  isOwner: boolean;
}) {
  const t = useTranslations("Admin.categories");
  const tc = useTranslations("Admin.common");
  const tp = useTranslations("Admin.products");
  const router = useRouter();
  const [list, setList] = useState(categories);
  const [seen, setSeen] = useState(categories);
  if (seen !== categories) {
    setSeen(categories);
    setList(categories);
  }
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const res = await saveCategory(draft);
      if (!res.ok) {
        setError(
          res.error === "slugTaken"
            ? t("slugTaken")
            : res.fieldErrors?.slug === "slug"
              ? tp("slugInvalid")
              : res.fieldErrors?.nameEn
                ? `${t("nameEn")}: ${tc("required")}`
                : tc("error"),
        );
        return;
      }
      toast.success(draft.id ? t("updated") : t("created"));
      setDraft(null);
      router.refresh();
    } catch {
      setError(tc("offline"));
    } finally {
      setBusy(false);
    }
  }

  async function move(index: number, dir: -1 | 1) {
    const next = [...list];
    const [item] = next.splice(index, 1);
    next.splice(index + dir, 0, item);
    const before = list;
    setList(next);
    const res = await reorderCategories(next.map((c) => c.id)).catch(() => ({
      ok: false as const,
      error: "offline",
    }));
    if (!res.ok) {
      setList(before);
      toast.error(tc("error"));
    }
  }

  async function toggle(c: AdminCategory, active: boolean) {
    setList((l) =>
      l.map((x) => (x.id === c.id ? { ...x, isActive: active } : x)),
    );
    const res = await setCategoryActive(c.id, active).catch(() => ({
      ok: false as const,
      error: "offline",
    }));
    if (!res.ok) {
      setList((l) =>
        l.map((x) => (x.id === c.id ? { ...x, isActive: !active } : x)),
      );
      toast.error(tc("error"));
    }
  }

  return (
    <div className="space-y-4">
      {draft ? (
        <form
          onSubmit={submit}
          className="grid gap-3 rounded-2xl bg-card p-4 shadow-card sm:grid-cols-2"
        >
          <div className="space-y-1.5">
            <Label htmlFor="c-name-en" className="font-semibold">
              {t("nameEn")}
            </Label>
            <Input
              id="c-name-en"
              value={draft.nameEn}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  nameEn: e.target.value,
                  slug: draft.id ? draft.slug : slugify(e.target.value),
                })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-name-gu" className="font-semibold">
              {t("nameGu")}
            </Label>
            <Input
              id="c-name-gu"
              lang="gu"
              value={draft.nameGu}
              onChange={(e) => setDraft({ ...draft, nameGu: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-slug" className="font-semibold">
              {t("slug")}
            </Label>
            <Input
              id="c-slug"
              value={draft.slug}
              onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
            />
          </div>
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-semibold">{t("icon")}</legend>
            <div
              className="flex flex-wrap gap-1"
              role="radiogroup"
              aria-label={t("icon")}
            >
              {Object.keys(CATEGORY_ICONS).map((name) => (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={draft.icon === name}
                  aria-label={name}
                  title={name}
                  onClick={() => setDraft({ ...draft, icon: name })}
                  className={`flex size-11 items-center justify-center rounded-xl border ${draft.icon === name ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary"}`}
                >
                  <CategoryIcon icon={name} className="size-5" />
                </button>
              ))}
            </div>
          </fieldset>
          <div className="sm:col-span-2">
            <FormAlert message={error} />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={busy}>
              {busy ? tc("saving") : tc("save")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDraft(null)}
            >
              {tc("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <Button size="lg" onClick={() => setDraft(EMPTY)}>
          <PlusIcon aria-hidden data-icon="inline-start" />
          {t("add")}
        </Button>
      )}

      <ul className="space-y-2">
        {list.map((c, i) => (
          <li
            key={c.id}
            // Phones: icon + name on one row, switch + buttons on the next.
            className="grid grid-cols-[2.75rem_1fr] items-center gap-3 rounded-2xl bg-card p-3 shadow-card sm:flex"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-brand">
              <CategoryIcon icon={c.icon} className="size-6" />
            </span>
            <span className="min-w-0 sm:flex-1">
              <span className="block font-semibold">{c.nameEn}</span>
              <span className="block text-sm text-muted-foreground">
                {[c.nameGu, t("productCount", { count: c.productCount })]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <div className="col-span-2 flex items-center justify-between gap-2 sm:justify-end">
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                <Switch
                  checked={c.isActive}
                  onCheckedChange={(v) => toggle(c, v)}
                  aria-label={`${t("visible")}: ${c.nameEn}`}
                />
                <span className="hidden sm:inline">
                  {c.isActive ? tc("active") : tc("hidden")}
                </span>
              </label>
              <div className="flex">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${tc("moveUp")}: ${c.nameEn}`}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  <ArrowUpIcon aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${tc("moveDown")}: ${c.nameEn}`}
                  disabled={i === list.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDownIcon aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${tc("edit")}: ${c.nameEn}`}
                  onClick={() =>
                    setDraft({
                      id: c.id,
                      nameEn: c.nameEn,
                      nameGu: c.nameGu ?? "",
                      slug: c.slug,
                      icon: c.icon ?? "package",
                    })
                  }
                >
                  <PencilIcon aria-hidden />
                </Button>
                {isOwner && (
                  <ConfirmDialog
                    title={t("deleteConfirm", { name: c.nameEn })}
                    confirmLabel={tc("delete")}
                    onConfirm={async () => {
                      const res = await deleteCategory(c.id);
                      if (!res.ok) {
                        toast.error(
                          res.error === "notEmpty"
                            ? t("notEmpty")
                            : tc("error"),
                        );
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
                        aria-label={`${tc("delete")}: ${c.nameEn}`}
                        onClick={open}
                      >
                        <Trash2Icon aria-hidden />
                      </Button>
                    )}
                  />
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
