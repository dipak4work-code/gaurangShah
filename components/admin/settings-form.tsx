"use client";

import imageCompression from "browser-image-compression";
import { CopyIcon, ImagePlusIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import {
  countCustomerData,
  deleteCustomerData,
  saveSettings,
} from "@/app/actions/admin-ops";
import { FormAlert } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useRouter } from "@/i18n/navigation";
import type { AdminSettings } from "@/lib/data/admin-ops";
import { createBrowserSupabase } from "@/lib/supabase/browser";

import { ConfirmDialog } from "./confirm-dialog";

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const DAY_NAMES: Record<(typeof DAYS)[number], string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

type FormValues = Omit<AdminSettings, "logoUrl">;

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-3 rounded-2xl bg-card p-4 shadow-card sm:grid-cols-2">
      <h2 className="text-lg font-bold sm:col-span-2">{title}</h2>
      {children}
    </section>
  );
}

export function SettingsForm({ settings }: { settings: AdminSettings }) {
  const t = useTranslations("Admin.settings");
  const tc = useTranslations("Admin.common");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [logo, setLogo] = useState<{
    path: string | null;
    preview: string | null;
  }>({
    path: settings.logoPath,
    preview: settings.logoUrl,
  });
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { logoUrl: _logoUrl, ...defaults } = settings;
  const form = useForm<FormValues>({ defaultValues: defaults });
  const { isSubmitting } = form.formState;
  const hours = useWatch({ control: form.control, name: "workingHours" });

  const err = (key: string) => {
    const code = fieldErrors[key];
    if (!code) return undefined;
    const map: Record<string, string> = {
      required: tc("required"),
      invalidWhatsapp: t("invalidWhatsapp"),
      invalidEmail: t("invalidEmail"),
      invalidMap: t("invalidMap"),
      invalidTime: t("invalidTime"),
    };
    return map[code] ?? tc("error");
  };

  async function uploadLogo(file: File) {
    setUploading(true);
    try {
      const blob = await imageCompression(file, {
        maxSizeMB: 0.1,
        maxWidthOrHeight: 512,
        fileType: "image/webp",
        useWebWorker: true,
      });
      const path = `branding/${crypto.randomUUID()}.webp`;
      const { error: upErr } = await createBrowserSupabase()
        .storage.from("offers")
        .upload(path, blob, {
          contentType: "image/webp",
          cacheControl: "31536000",
        });
      if (upErr) throw upErr;
      setLogo({ path, preview: URL.createObjectURL(blob) });
    } catch (e) {
      console.error(e);
      toast.error(tc("error"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function onSubmit(values: FormValues) {
    setError(null);
    setFieldErrors({});
    try {
      const res = await saveSettings({ ...values, logoPath: logo.path });
      if (!res.ok) {
        setFieldErrors(res.fieldErrors ?? {});
        setError(res.error === "ownerOnly" ? tc("ownerOnly") : tc("error"));
        return;
      }
      toast.success(t("saved"));
      router.refresh();
    } catch {
      setError(tc("offline"));
    }
  }

  const text = (
    name: keyof FormValues,
    label: string,
    opts: {
      hint?: string;
      lang?: string;
      type?: string;
      inputMode?: "tel" | "email" | "decimal";
    } = {},
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={`s-${name}`} className="font-semibold">
        {label}
      </Label>
      <Input
        id={`s-${name}`}
        lang={opts.lang}
        type={opts.type}
        inputMode={opts.inputMode}
        aria-invalid={!!fieldErrors[name]}
        {...form.register(name)}
      />
      {opts.hint && (
        <p className="text-sm text-muted-foreground">{opts.hint}</p>
      )}
      {err(name) && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {err(name)}
        </p>
      )}
    </div>
  );

  const area = (name: "aboutEn" | "aboutGu", label: string, lang?: string) => (
    <div className="space-y-1.5 sm:col-span-2">
      <Label htmlFor={`s-${name}`} className="font-semibold">
        {label}
      </Label>
      <textarea
        id={`s-${name}`}
        lang={lang}
        rows={4}
        className="w-full rounded-xl border border-input bg-card px-3 py-2 text-base"
        {...form.register(name)}
      />
    </div>
  );

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="space-y-4"
    >
      <Section title={t("shop")}>
        {text("shopNameEn", t("shopNameEn"))}
        {text("shopNameGu", t("shopNameGu"), { lang: "gu" })}
        <div className="space-y-2 sm:col-span-2">
          <p className="text-sm font-semibold">{t("logo")}</p>
          {logo.preview && (
            // eslint-disable-next-line @next/next/no-img-element -- may be a local blob preview
            <img
              src={logo.preview}
              alt=""
              className="size-20 rounded-xl border object-contain"
            />
          )}
          <p className="text-sm text-muted-foreground">{t("logoHint")}</p>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              id="logo-upload"
              onChange={(e) =>
                e.target.files?.[0] && uploadLogo(e.target.files[0])
              }
            />
            <Button
              type="button"
              variant="outline"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlusIcon aria-hidden data-icon="inline-start" />
              {uploading ? tc("saving") : t("chooseLogo")}
            </Button>
            {logo.path && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                onClick={() => setLogo({ path: null, preview: null })}
              >
                {t("removeLogo")}
              </Button>
            )}
          </div>
        </div>
      </Section>

      <Section title={t("contact")}>
        {text("addressEn", t("addressEn"))}
        {text("addressGu", t("addressGu"), { lang: "gu" })}
        {text("phone", t("phone"), { type: "tel", inputMode: "tel" })}
        {text("whatsappNumber", t("whatsapp"), {
          inputMode: "tel",
          hint: t("whatsappHint"),
        })}
        {text("email", t("email"), { type: "email", inputMode: "email" })}
        {text("notificationEmail", t("notificationEmail"), {
          type: "email",
          inputMode: "email",
          hint: t("notificationEmailHint"),
        })}
      </Section>

      <section className="space-y-3 rounded-2xl bg-card p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{t("hours")}</h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              const mon = form.getValues("workingHours.mon");
              for (const d of DAYS.slice(1))
                form.setValue(
                  `workingHours.${d}`,
                  { ...mon },
                  { shouldDirty: true },
                );
            }}
          >
            <CopyIcon aria-hidden data-icon="inline-start" />
            {t("copyToAll")}
          </Button>
        </div>
        <ul className="divide-y">
          {DAYS.map((d) => {
            const closed = hours?.[d]?.closed;
            const dayError = Object.keys(fieldErrors).some((k) =>
              k.startsWith(`workingHours.${d}`),
            );
            return (
              <li key={d} className="flex flex-wrap items-center gap-3 py-2">
                <span className="w-28 font-semibold">{DAY_NAMES[d]}</span>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                  <Switch
                    checked={!closed}
                    onCheckedChange={(open) =>
                      form.setValue(`workingHours.${d}.closed`, !open, {
                        shouldDirty: true,
                      })
                    }
                    aria-label={`${DAY_NAMES[d]}: ${closed ? t("closed") : t("open")}`}
                  />
                  {closed ? t("closed") : ""}
                </label>
                {!closed && (
                  <>
                    <label className="flex items-center gap-1 text-sm">
                      <span className="text-muted-foreground">{t("open")}</span>
                      <input
                        type="time"
                        className="h-11 rounded-xl border border-input bg-background px-2 text-base"
                        {...form.register(`workingHours.${d}.open`)}
                      />
                    </label>
                    <label className="flex items-center gap-1 text-sm">
                      <span className="text-muted-foreground">
                        {t("close")}
                      </span>
                      <input
                        type="time"
                        className="h-11 rounded-xl border border-input bg-background px-2 text-base"
                        {...form.register(`workingHours.${d}.close`)}
                      />
                    </label>
                  </>
                )}
                {dayError && (
                  <span
                    role="alert"
                    className="text-sm font-medium text-destructive"
                  >
                    {t("invalidTime")}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <Section title={t("map")}>
        <div className="sm:col-span-2">
          {text("mapEmbedUrl", t("mapEmbed"), { hint: t("mapEmbedHint") })}
        </div>
        {text("mapLat", t("lat"), { inputMode: "decimal" })}
        {text("mapLng", t("lng"), { inputMode: "decimal" })}
      </Section>

      <Section title={t("legal")}>
        {text("fssaiNumber", t("fssai"))}
        {text("gstin", t("gstin"))}
      </Section>

      <Section title={t("about")}>
        {area("aboutEn", t("aboutEn"))}
        {area("aboutGu", t("aboutGu"), "gu")}
      </Section>

      <FormAlert message={error} />
      <div className="sticky bottom-[calc(var(--spacing-bottom-nav)+env(safe-area-inset-bottom)+0.5rem)] z-20 rounded-2xl bg-card/95 p-3 shadow-card backdrop-blur md:bottom-4">
        <Button type="submit" size="lg" disabled={isSubmitting || uploading}>
          {isSubmitting ? tc("saving") : tc("save")}
        </Button>
      </div>
    </form>
  );
}

/** DPDP: find and permanently delete all enquiries for a customer's mobile number. */
export function CustomerDataDeletion() {
  const t = useTranslations("Admin.settings");
  const tc = useTranslations("Admin.common");
  const tErr = useTranslations("Form.errors");
  const [mobile, setMobile] = useState("");
  const [found, setFound] = useState<{ mobile: string; count: number } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  async function find(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFound(null);
    const res = await countCustomerData(mobile).catch(() => null);
    if (!res) return setError(tc("offline"));
    if (!res.ok)
      return setError(
        res.error === "mobileInvalid" ? tErr("mobileInvalid") : tc("error"),
      );
    setFound(res.data);
  }

  return (
    <section
      aria-labelledby="data-heading"
      className="space-y-3 rounded-2xl border-2 border-destructive/30 bg-card p-4 shadow-card"
    >
      <h2 id="data-heading" className="text-lg font-bold">
        {t("dataTitle")}
      </h2>
      <p className="text-muted-foreground">{t("dataIntro")}</p>
      <form onSubmit={find} className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="data-mobile" className="font-semibold">
            {t("dataMobile")}
          </Label>
          <Input
            id="data-mobile"
            type="tel"
            inputMode="tel"
            value={mobile}
            onChange={(e) => {
              setMobile(e.target.value);
              setFound(null);
            }}
            className="w-48"
          />
        </div>
        <Button type="submit" variant="outline">
          <SearchIcon aria-hidden data-icon="inline-start" />
          {t("dataFind")}
        </Button>
      </form>
      <FormAlert message={error} />
      {found && (
        <div className="space-y-2" role="status">
          <p className="font-medium">
            {t("dataFound", { count: found.count })}
          </p>
          {found.count > 0 && (
            <ConfirmDialog
              title={t("dataConfirm", {
                count: found.count,
                mobile: found.mobile,
              })}
              confirmLabel={t("dataDelete")}
              onConfirm={async () => {
                const res = await deleteCustomerData(found.mobile);
                if (!res.ok) {
                  toast.error(tc("error"));
                  return;
                }
                toast.success(t("dataDeleted", { count: res.data.count }));
                setFound({ ...found, count: 0 });
              }}
              trigger={(open) => (
                <Button
                  type="button"
                  className="bg-destructive text-white hover:bg-destructive/90"
                  onClick={open}
                >
                  <Trash2Icon aria-hidden data-icon="inline-start" />
                  {t("dataDelete")}
                </Button>
              )}
            />
          )}
        </div>
      )}
    </section>
  );
}
