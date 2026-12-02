"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheckIcon, MessageCircleIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { submitEnquiry, type EnquiryResult } from "@/app/actions/enquiry";
import { ConsentField, FormAlert, TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import type { EnquiryTarget } from "@/lib/enquiry/store";
import {
  enquiryFormSchema,
  type EnquiryFormInput,
  type EnquiryFormValues,
} from "@/lib/validation/enquiry";

import { Turnstile } from "./turnstile";

type ServerError = Exclude<EnquiryResult, { ok: true }>["error"] | "offline";

/**
 * Enquiry form: name, mobile, optional message, consent, Turnstile.
 * Used in the product enquiry sheet and on the Contact page (target = null).
 */
export function EnquiryForm({
  target,
  onSent,
}: {
  target: EnquiryTarget | null;
  onSent?: () => void;
}) {
  const t = useTranslations("Enquiry");
  const tForm = useTranslations("Form");
  const tErr = useTranslations("Form.errors");
  const tCommon = useTranslations("Common");
  const locale = useLocale() as "gu" | "en";

  const [token, setToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [serverError, setServerError] = useState<ServerError | null>(null);
  const [done, setDone] = useState<{
    ref: number;
    waUrl: string | null;
  } | null>(null);

  const form = useForm<EnquiryFormInput, unknown, EnquiryFormValues>({
    resolver: zodResolver(enquiryFormSchema),
    defaultValues: { name: "", mobile: "", message: "", consent: false },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: EnquiryFormValues) {
    setServerError(null);
    if (!token) {
      form.setError("root", { message: "captchaRequired" });
      return;
    }
    let result: EnquiryResult;
    try {
      result = await submitEnquiry({
        ...values,
        locale,
        turnstileToken: token,
        productId: target?.productId ?? null,
        variantId: target?.variantId ?? null,
        qty: target?.qty ?? 1,
      });
    } catch {
      setServerError("offline");
      return;
    }
    if (result.ok) {
      setDone({ ref: result.ref, waUrl: result.waUrl });
      onSent?.();
      return;
    }
    if (result.fieldErrors) {
      for (const [field, key] of Object.entries(result.fieldErrors)) {
        if (field in values)
          form.setError(field as keyof EnquiryFormValues, { message: key });
      }
    }
    setServerError(result.error);
    // Turnstile tokens are single-use: get a fresh one for the next attempt.
    setCaptchaKey((k) => k + 1);
  }

  if (done) {
    return (
      <div className="space-y-4 py-2 text-center" role="status">
        <CircleCheckIcon aria-hidden className="mx-auto size-12 text-brand" />
        <p className="text-lg font-bold">
          {t("successTitle", { ref: done.ref })}
        </p>
        <p className="text-muted-foreground">{t("successBody")}</p>
        {done.waUrl && (
          <Button
            asChild
            size="lg"
            className="w-full bg-whatsapp text-whatsapp-ink hover:bg-whatsapp/85"
          >
            <a href={done.waUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircleIcon aria-hidden data-icon="inline-start" />
              {t("alsoWhatsApp")}
            </a>
          </Button>
        )}
        {!target && (
          <Button
            variant="outline"
            onClick={() => {
              form.reset();
              setDone(null);
              setCaptchaKey((k) => k + 1);
            }}
          >
            {t("another")}
          </Button>
        )}
      </div>
    );
  }

  const serverMessage =
    serverError === "offline"
      ? tCommon("offline")
      : serverError && serverError !== "validation"
        ? tErr(serverError)
        : errors.root?.message === "captchaRequired"
          ? tForm("captchaWait")
          : null;

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="space-y-4"
    >
      <TextField
        label={tForm("name")}
        autoComplete="name"
        enterKeyHint="next"
        error={errors.name?.message}
        {...form.register("name")}
      />
      <TextField
        label={tForm("mobile")}
        hint={tForm("mobileHint")}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        enterKeyHint="next"
        error={errors.mobile?.message}
        {...form.register("mobile")}
      />
      <TextField
        label={tForm("message")}
        placeholder={target ? undefined : tForm("messagePlaceholder")}
        multiline
        rows={3}
        maxLength={1000}
        error={errors.message?.message}
        {...form.register("message")}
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
      <FormAlert message={serverMessage} />
      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={isSubmitting}
      >
        {isSubmitting ? t("sending") : t("submit")}
      </Button>
    </form>
  );
}
