"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { deleteProduct, saveProduct } from "@/app/actions/admin-catalog";
import { FormAlert } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useRouter } from "@/i18n/navigation";
import { slugify, UNITS } from "@/lib/catalog/csv";
import type { AdminCategory, AdminProduct } from "@/lib/data/admin";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  productSchema,
  type ProductInput,
  type ProductValues,
} from "@/lib/validation/admin";

import { ConfirmDialog } from "./confirm-dialog";

function FieldWrap({
  id,
  label,
  hint,
  error,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="font-semibold">
        {label}
      </Label>
      {children}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function ProductEditor({
  product,
  categories,
  isOwner,
}: {
  product: AdminProduct | null;
  categories: AdminCategory[];
  isOwner: boolean;
}) {
  const t = useTranslations("Admin.products");
  const tc = useTranslations("Admin.common");
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(Boolean(product));

  const form = useForm<ProductInput, unknown, ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: product
      ? {
          id: product.id,
          slug: product.slug,
          categoryId: product.categoryId,
          brand: product.brand ?? "",
          nameEn: product.nameEn,
          nameGu: product.nameGu ?? "",
          descriptionEn: product.descriptionEn ?? "",
          descriptionGu: product.descriptionGu ?? "",
          isFeatured: product.isFeatured,
          isActive: product.isActive,
          variants: product.variants.map((v) => ({
            id: v.id,
            label: v.label,
            quantity: v.quantity,
            unit: v.unit,
            price: v.price,
            inStock: v.inStock,
          })),
        }
      : {
          slug: "",
          categoryId: categories[0]?.id ?? "",
          brand: "",
          nameEn: "",
          nameGu: "",
          descriptionEn: "",
          descriptionGu: "",
          isFeatured: false,
          isActive: true,
          variants: [
            { label: "1 kg", quantity: 1, unit: "kg", price: 0, inStock: true },
          ],
        },
  });
  const { errors, isSubmitting } = form.formState;
  const slugValue = useWatch({ control: form.control, name: "slug" });
  // keyName "key": keep our own `id` (the variant's DB id) intact in each row.
  const variants = useFieldArray({
    control: form.control,
    name: "variants",
    keyName: "key",
  });

  const message = (key?: string) => {
    if (!key) return undefined;
    const map: Record<string, string> = {
      required: tc("required"),
      slug: t("slugInvalid"),
      slugTaken: t("slugTaken"),
      positive: t("invalidNumber"),
      price: t("invalidNumber"),
      duplicateLabel: t("duplicateLabel"),
      needVariant: t("needVariant"),
    };
    return map[key] ?? t("invalidNumber");
  };

  async function onSubmit(values: ProductValues) {
    setFormError(null);
    let res: Awaited<ReturnType<typeof saveProduct>>;
    try {
      res = await saveProduct(values);
    } catch {
      setFormError(tc("offline"));
      return;
    }
    if (!res.ok) {
      for (const [field, key] of Object.entries(res.fieldErrors ?? {})) {
        form.setError(field as keyof ProductInput, { message: key });
      }
      setFormError(
        res.error === "invalid"
          ? t("invalid")
          : res.error === "slugTaken"
            ? t("slugTaken")
            : res.error === "duplicateLabel"
              ? t("duplicateLabel")
              : res.error === "ownerOnly"
                ? tc("ownerOnly")
                : tc("error"),
      );
      return;
    }
    toast.success(product ? t("updated") : t("created"));
    if (!product) router.replace(`/admin/products/${res.data.id}`);
    else router.refresh();
  }

  const nameEnField = form.register("nameEn", {
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!slugTouched) form.setValue("slug", slugify(e.target.value));
    },
  });

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="space-y-6"
    >
      <section className="grid gap-4 rounded-2xl bg-card p-4 shadow-card sm:grid-cols-2">
        <FieldWrap
          id="nameEn"
          label={t("nameEn")}
          error={message(errors.nameEn?.message)}
        >
          <Input id="nameEn" aria-invalid={!!errors.nameEn} {...nameEnField} />
        </FieldWrap>
        <FieldWrap id="nameGu" label={t("nameGu")} hint={t("nameGuHint")}>
          <Input id="nameGu" lang="gu" {...form.register("nameGu")} />
        </FieldWrap>
        <FieldWrap
          id="categoryId"
          label={t("category")}
          error={message(errors.categoryId?.message)}
        >
          <select
            id="categoryId"
            className="h-11 w-full rounded-xl border border-input bg-card px-3 text-base"
            {...form.register("categoryId")}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameEn}
                {c.isActive ? "" : ` (${tc("hidden")})`}
              </option>
            ))}
          </select>
        </FieldWrap>
        <FieldWrap id="brand" label={t("brand")} hint={t("brandHint")}>
          <Input id="brand" {...form.register("brand")} />
        </FieldWrap>
        <FieldWrap
          id="slug"
          label={t("slug")}
          hint={t("slugHint", { slug: slugValue || "…" })}
          error={message(errors.slug?.message)}
          className="sm:col-span-2"
        >
          <Input
            id="slug"
            aria-invalid={!!errors.slug}
            {...form.register("slug", { onChange: () => setSlugTouched(true) })}
          />
        </FieldWrap>
        <FieldWrap id="descriptionEn" label={t("descriptionEn")}>
          <textarea
            id="descriptionEn"
            rows={3}
            className="w-full rounded-xl border border-input bg-card px-3 py-2 text-base"
            {...form.register("descriptionEn")}
          />
        </FieldWrap>
        <FieldWrap id="descriptionGu" label={t("descriptionGu")}>
          <textarea
            id="descriptionGu"
            lang="gu"
            rows={3}
            className="w-full rounded-xl border border-input bg-card px-3 py-2 text-base"
            {...form.register("descriptionGu")}
          />
        </FieldWrap>
        <div className="flex flex-col gap-2 sm:col-span-2">
          {(["isActive", "isFeatured"] as const).map((name) => (
            <Controller
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(v) => field.onChange(v === true)}
                  />
                  {t(name)}
                </label>
              )}
            />
          ))}
        </div>
      </section>

      <section
        aria-labelledby="variants-heading"
        className="space-y-3 rounded-2xl bg-card p-4 shadow-card"
      >
        <div>
          <h2 id="variants-heading" className="text-lg font-bold">
            {t("variants")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("variantsHint")}</p>
        </div>
        {errors.variants?.root?.message || errors.variants?.message ? (
          <FormAlert
            message={message(
              errors.variants?.root?.message ?? errors.variants?.message,
            )!}
          />
        ) : null}
        <ul className="space-y-3">
          {variants.fields.map((field, i) => {
            const e = errors.variants?.[i];
            const existing = product?.variants.find((v) => v.id === field.id);
            return (
              <li key={field.key} className="rounded-xl border p-3">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1.2fr_0.8fr_0.8fr_1fr]">
                  <FieldWrap
                    id={`v${i}-label`}
                    label={t("label")}
                    error={message(e?.label?.message)}
                    className="col-span-2 sm:col-span-1"
                  >
                    <Input
                      id={`v${i}-label`}
                      placeholder={t("labelPlaceholder")}
                      {...form.register(`variants.${i}.label`)}
                    />
                  </FieldWrap>
                  <FieldWrap
                    id={`v${i}-qty`}
                    label={t("quantity")}
                    error={message(e?.quantity?.message)}
                  >
                    <Input
                      id={`v${i}-qty`}
                      inputMode="decimal"
                      {...form.register(`variants.${i}.quantity`)}
                    />
                  </FieldWrap>
                  <FieldWrap id={`v${i}-unit`} label={t("unit")}>
                    <select
                      id={`v${i}-unit`}
                      className="h-11 w-full rounded-xl border border-input bg-card px-2 text-base"
                      {...form.register(`variants.${i}.unit`)}
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </FieldWrap>
                  <FieldWrap
                    id={`v${i}-price`}
                    label={t("price")}
                    error={message(e?.price?.message)}
                    className="col-span-2 sm:col-span-1"
                  >
                    <Input
                      id={`v${i}-price`}
                      inputMode="decimal"
                      className="text-lg font-bold"
                      {...form.register(`variants.${i}.price`)}
                    />
                  </FieldWrap>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <Controller
                    control={form.control}
                    name={`variants.${i}.inStock`}
                    render={({ field: f }) => (
                      <label className="flex min-h-11 cursor-pointer items-center gap-2 font-medium">
                        <Switch
                          checked={f.value}
                          onCheckedChange={f.onChange}
                        />
                        {t("inStock")}
                      </label>
                    )}
                  />
                  {existing && (
                    <span className="text-sm text-muted-foreground">
                      {t("priceUpdated", {
                        date: formatDate(existing.priceUpdatedAt, "en"),
                      })}
                    </span>
                  )}
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={tc("moveUp")}
                      disabled={i === 0}
                      onClick={() => variants.move(i, i - 1)}
                    >
                      <ArrowUpIcon aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={tc("moveDown")}
                      disabled={i === variants.fields.length - 1}
                      onClick={() => variants.move(i, i + 1)}
                    >
                      <ArrowDownIcon aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      aria-label={t("removeVariant")}
                      disabled={variants.fields.length === 1}
                      onClick={() => variants.remove(i)}
                    >
                      <Trash2Icon aria-hidden />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            variants.append({
              label: "",
              quantity: 1,
              unit: "kg",
              price: 0,
              inStock: true,
            })
          }
        >
          <PlusIcon aria-hidden data-icon="inline-start" />
          {t("addVariant")}
        </Button>
      </section>

      <FormAlert message={formError} />

      <div className="sticky bottom-[calc(var(--spacing-bottom-nav)+env(safe-area-inset-bottom)+0.5rem)] z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card/95 p-3 shadow-card backdrop-blur md:bottom-4">
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? tc("saving") : tc("save")}
        </Button>
        {product && isOwner && (
          <ConfirmDialog
            title={t("deleteConfirm", { name: product.nameEn })}
            description={`${tc("cannotUndo")} ${t("deleteHint")}`}
            confirmLabel={tc("delete")}
            onConfirm={async () => {
              const res = await deleteProduct(product.id);
              if (!res.ok) {
                toast.error(
                  res.error === "ownerOnly" ? tc("ownerOnly") : tc("error"),
                );
                return;
              }
              toast.success(t("deleted"));
              router.replace("/admin/products");
            }}
            trigger={(open) => (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                onClick={open}
              >
                <Trash2Icon aria-hidden data-icon="inline-start" />
                {tc("delete")}
              </Button>
            )}
          />
        )}
      </div>
    </form>
  );
}
