"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  CircleCheckIcon,
  InfoIcon,
  LayoutGridIcon,
  MessageCircleIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import {
  getListStatus,
  submitList,
  type EnquiryResult,
  type ListItemStatus,
} from "@/app/actions/enquiry";
import { ProductImage } from "@/components/catalog/product-image";
import { Turnstile } from "@/components/enquiry/turnstile";
import { ConsentField, FormAlert, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { formatPrice } from "@/lib/format";
import { pick } from "@/lib/i18n/localize";
import { type ListItem, useListHydrated, useListStore } from "@/lib/list/store";
import {
  listFormSchema,
  type ListFormInput,
  type ListFormValues,
} from "@/lib/validation/enquiry";

import { QuantityStepper } from "./quantity-stepper";

type ServerError = Exclude<EnquiryResult, { ok: true }>["error"] | "offline";

export function MyList() {
  const t = useTranslations("List");
  const locale = useLocale() as "gu" | "en";
  const hydrated = useListHydrated();
  const itemsMap = useListStore((s) => s.items);
  const items = useMemo(
    () => Object.values(itemsMap).sort((a, b) => a.addedAt - b.addedAt),
    [itemsMap],
  );

  const [status, setStatus] = useState<Record<string, ListItemStatus> | null>(
    null,
  );
  const [notices, setNotices] = useState<string[]>([]);
  const [sent, setSent] = useState<{
    ref: number;
    waUrl: string | null;
  } | null>(null);
  const checked = useRef(false);

  // Once per visit: re-check the saved list against the live catalog.
  useEffect(() => {
    if (!hydrated || checked.current) return;
    checked.current = true;
    const saved = Object.values(useListStore.getState().items);
    if (saved.length === 0) return;

    getListStatus(saved.map((i) => i.variantId))
      .then((fresh) => {
        const store = useListStore.getState();
        const messages: string[] = [];
        let removed = 0;
        for (const item of saved) {
          const s = fresh[item.variantId];
          if (!s) {
            store.remove(item.variantId);
            removed++;
            continue;
          }
          const name = pick(locale, s.nameEn, s.nameGu);
          if (s.price !== item.price) {
            messages.push(
              t("priceChanged", {
                name,
                label: s.label,
                price: formatPrice(s.price, locale),
              }),
            );
          }
          if (!s.inStock)
            messages.push(t("nowOutOfStock", { name, label: s.label }));
          store.refresh(item.variantId, {
            nameEn: s.nameEn,
            nameGu: s.nameGu,
            label: s.label,
            price: s.price,
            slug: s.slug,
          });
        }
        if (removed) messages.unshift(t("removedItems", { count: removed }));
        setNotices(messages);
        setStatus(fresh);
      })
      .catch(() => setStatus({})); // offline: fall back to the saved snapshot
  }, [hydrated, locale, t]);

  if (!hydrated) {
    return (
      <div className="space-y-3" aria-busy>
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    );
  }

  if (sent) return <SentState sent={sent} />;

  if (items.length === 0) {
    return (
      <div className="rounded-2xl bg-card p-8 text-center shadow-card">
        <p className="text-xl font-bold">{t("empty")}</p>
        <p className="mt-2 text-muted-foreground">{t("emptyHint")}</p>
        <Button asChild size="lg" className="mt-6">
          <Link href="/categories">
            <LayoutGridIcon aria-hidden data-icon="inline-start" />
            {t("browse")}
          </Link>
        </Button>
      </div>
    );
  }

  // Group by category (catalog order); unknown/offline items go last.
  const groups = new Map<
    string,
    { title: string; order: number; items: ListItem[] }
  >();
  for (const item of items) {
    const cat = status?.[item.variantId]?.category;
    const key = cat?.slug ?? "_other";
    if (!groups.has(key)) {
      groups.set(key, {
        title: cat ? pick(locale, cat.nameEn, cat.nameGu) : "",
        order: cat?.sortOrder ?? 9999,
        items: [],
      });
    }
    groups.get(key)!.items.push(item);
  }
  const sortedGroups = [...groups.values()].sort((a, b) => a.order - b.order);

  const isInStock = (i: ListItem) => status?.[i.variantId]?.inStock ?? true;
  const total = items
    .filter(isInStock)
    .reduce((sum, i) => sum + i.price * i.qty, 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
      <div className="space-y-4">
        {notices.length > 0 && (
          <div
            role="status"
            className="rounded-2xl border-2 border-saffron/60 bg-saffron/10 p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="flex items-center gap-2 font-semibold">
                <InfoIcon aria-hidden className="size-5 shrink-0" />
                {t("changedHeading")}
              </p>
              <Button variant="ghost" size="sm" onClick={() => setNotices([])}>
                {t("dismiss")}
              </Button>
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              {notices.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <p className="font-medium text-muted-foreground">
            {t("itemCount", { count: items.length })}
          </p>
          <ClearListButton />
        </div>

        {sortedGroups.map((group) => (
          <section
            key={group.title || "other"}
            aria-label={group.title || undefined}
            className="space-y-2"
          >
            {group.title && (
              <h2 className="text-lg font-bold">{group.title}</h2>
            )}
            <ul className="space-y-2">
              {group.items.map((item) => (
                <ListRow
                  key={item.variantId}
                  item={item}
                  locale={locale}
                  inStock={isInStock(item)}
                  imageUrl={status?.[item.variantId]?.imageUrl ?? null}
                  icon={status?.[item.variantId]?.icon ?? null}
                />
              ))}
            </ul>
          </section>
        ))}

        <p className="flex items-center justify-between gap-2 rounded-2xl bg-secondary p-4 text-lg">
          <span className="font-medium">{t("approxTotal")}</span>
          <span className="font-bold">{formatPrice(total, locale)}</span>
        </p>
      </div>

      <SendListForm items={items} onSent={setSent} />
    </div>
  );
}

function ListRow({
  item,
  locale,
  inStock,
  imageUrl,
  icon,
}: {
  item: ListItem;
  locale: "gu" | "en";
  inStock: boolean;
  imageUrl: string | null;
  icon: string | null;
}) {
  const t = useTranslations("List");
  const setQty = useListStore((s) => s.setQty);
  const remove = useListStore((s) => s.remove);
  const name = pick(locale, item.nameEn, item.nameGu);

  return (
    <li className="flex gap-3 rounded-2xl bg-card p-3 shadow-card">
      <Link
        href={`/products/${item.slug}`}
        tabIndex={-1}
        aria-hidden
        className="w-16 shrink-0"
      >
        <ProductImage src={imageUrl} alt="" icon={icon} sizes="64px" />
      </Link>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/products/${item.slug}`}
              className="font-semibold underline-offset-4 hover:underline"
            >
              {name}
            </Link>
            <p className="text-sm text-muted-foreground">
              {item.label} ·{" "}
              {t("each", { price: formatPrice(item.price, locale) })}
            </p>
            {!inStock && (
              <p className="text-sm font-medium text-destructive">
                {t("outOfStock")}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => remove(item.variantId)}
            aria-label={t("remove", { name: `${name} ${item.label}` })}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <XIcon aria-hidden className="size-5" />
          </button>
        </div>
        <div className="flex items-center justify-between gap-2">
          <QuantityStepper
            value={item.qty}
            onChange={(q) => setQty(item.variantId, q)}
            label={`${t("quantity")}: ${name} ${item.label}`}
            className="w-36"
          />
          <p className="font-bold">
            {formatPrice(item.price * item.qty, locale)}
          </p>
        </div>
      </div>
    </li>
  );
}

function ClearListButton({ onCleared }: { onCleared?: () => void }) {
  const t = useTranslations("List");
  const tCommon = useTranslations("Common");
  const clear = useListStore((s) => s.clear);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        className="text-destructive"
        onClick={() => setOpen(true)}
      >
        <Trash2Icon aria-hidden data-icon="inline-start" />
        {t("clear")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={tCommon("close")} className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("clearConfirm")}</DialogTitle>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="outline">{t("cancel")}</Button>
            </DialogClose>
            <Button
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                clear();
                setOpen(false);
                onCleared?.();
              }}
            >
              {t("clear")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function SendListForm({
  items,
  onSent,
}: {
  items: ListItem[];
  onSent: (sent: { ref: number; waUrl: string | null }) => void;
}) {
  const t = useTranslations("List");
  const tForm = useTranslations("Form");
  const tErr = useTranslations("Form.errors");
  const tCommon = useTranslations("Common");
  const locale = useLocale() as "gu" | "en";
  const [token, setToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [serverError, setServerError] = useState<ServerError | null>(null);
  const [captchaPending, setCaptchaPending] = useState(false);

  const form = useForm<ListFormInput, unknown, ListFormValues>({
    resolver: zodResolver(listFormSchema),
    defaultValues: { name: "", mobile: "", consent: false },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: ListFormValues) {
    setServerError(null);
    setCaptchaPending(false);
    if (!token) {
      setCaptchaPending(true);
      return;
    }
    let result: EnquiryResult;
    try {
      result = await submitList({
        ...values,
        locale,
        turnstileToken: token,
        items: items.map((i) => ({ variantId: i.variantId, qty: i.qty })),
      });
    } catch {
      setServerError("offline");
      return;
    }
    if (result.ok) {
      onSent({ ref: result.ref, waUrl: result.waUrl });
      window.scrollTo({ top: 0 });
      if (result.waUrl) window.location.assign(result.waUrl);
      return;
    }
    if (result.fieldErrors) {
      for (const [field, key] of Object.entries(result.fieldErrors)) {
        if (field in values)
          form.setError(field as keyof ListFormValues, { message: key });
      }
    }
    setServerError(result.error);
    setCaptchaKey((k) => k + 1);
  }

  const message =
    serverError === "offline"
      ? tCommon("offline")
      : serverError && serverError !== "validation"
        ? tErr(serverError)
        : captchaPending
          ? tForm("captchaWait")
          : null;

  return (
    <section
      aria-labelledby="send-heading"
      className="space-y-4 rounded-2xl bg-card p-4 shadow-card lg:sticky lg:top-20"
    >
      <h2 id="send-heading" className="text-lg font-bold">
        {t("sendHeading")}
      </h2>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="space-y-4"
      >
        <TextField
          label={tForm("name")}
          autoComplete="name"
          error={errors.name?.message}
          {...form.register("name")}
        />
        <TextField
          label={tForm("mobile")}
          hint={tForm("mobileHint")}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          error={errors.mobile?.message}
          {...form.register("mobile")}
        />
        <Controller
          control={form.control}
          name="consent"
          render={({ field, fieldState }) => (
            <ConsentField
              checked={field.value === true}
              onCheckedChange={field.onChange}
              error={fieldState.error?.message}
              privacyHref={`/${locale}/privacy`}
            />
          )}
        />
        <Turnstile onToken={setToken} resetKey={captchaKey} locale={locale} />
        <FormAlert message={message} />
        <Button
          type="submit"
          size="lg"
          className="w-full bg-whatsapp text-whatsapp-ink hover:bg-whatsapp/85"
          disabled={isSubmitting}
        >
          <MessageCircleIcon aria-hidden data-icon="inline-start" />
          {isSubmitting ? t("sending") : t("send")}
        </Button>
      </form>
    </section>
  );
}

function SentState({ sent }: { sent: { ref: number; waUrl: string | null } }) {
  const t = useTranslations("List");
  return (
    <div
      role="status"
      className="space-y-4 rounded-2xl bg-card p-6 text-center shadow-card"
    >
      <CircleCheckIcon aria-hidden className="mx-auto size-12 text-brand" />
      <p className="text-xl font-bold">{t("sentTitle", { ref: sent.ref })}</p>
      <p className="text-muted-foreground">
        {sent.waUrl ? t("sentBody") : t("sentNoWa")}
      </p>
      {sent.waUrl && (
        <Button
          asChild
          size="lg"
          className="w-full bg-whatsapp text-whatsapp-ink hover:bg-whatsapp/85 sm:w-auto"
        >
          <a href={sent.waUrl}>
            <MessageCircleIcon aria-hidden data-icon="inline-start" />
            {t("openWhatsApp")}
          </a>
        </Button>
      )}
      <p className="pt-2 text-sm text-muted-foreground">{t("keepOrClear")}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild variant="outline">
          <Link href="/categories">{t("browse")}</Link>
        </Button>
        <ClearListButton />
      </div>
    </div>
  );
}
