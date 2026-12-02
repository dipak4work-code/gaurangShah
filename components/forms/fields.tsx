"use client";

import { useTranslations } from "next-intl";
import { type ComponentProps, useId } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FormErrorKey } from "@/lib/validation/enquiry";
import { cn } from "@/lib/utils";

function FieldError({ id, error }: { id: string; error?: string }) {
  const t = useTranslations("Form.errors");
  if (!error) return null;
  const key = (error in ERROR_KEYS ? error : "invalid") as FormErrorKey;
  return (
    <p id={id} role="alert" className="text-sm font-medium text-destructive">
      {t(key)}
    </p>
  );
}

const ERROR_KEYS: Record<FormErrorKey, true> = {
  nameRequired: true,
  nameTooLong: true,
  mobileInvalid: true,
  messageTooLong: true,
  consentRequired: true,
  captchaRequired: true,
  listEmpty: true,
  invalid: true,
};

/** Labelled input with hint and translated inline error. */
export function TextField({
  label,
  hint,
  error,
  multiline = false,
  className,
  ...props
}: {
  label: string;
  hint?: string;
  error?: string;
  multiline?: boolean;
} & ComponentProps<"input"> &
  Pick<ComponentProps<"textarea">, "rows">) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy =
    [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="text-base font-semibold">
        {label}
      </Label>
      {multiline ? (
        <textarea
          id={id}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          rows={props.rows ?? 3}
          {...(props as ComponentProps<"textarea">)}
          className="w-full rounded-xl border border-input bg-card px-3 py-2 text-base placeholder:text-muted-foreground aria-invalid:border-destructive"
        />
      ) : (
        <Input
          id={id}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          {...props}
        />
      )}
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      <FieldError id={errorId} error={error} />
    </div>
  );
}

/** Required consent checkbox with a Privacy Policy link (opens in a new tab). */
export function ConsentField({
  checked,
  onCheckedChange,
  error,
  privacyHref,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  error?: string;
  privacyHref: string;
}) {
  const t = useTranslations("Form");
  const id = useId();
  return (
    <div className="space-y-1.5">
      <div className="flex items-start gap-3 rounded-xl border bg-card p-3">
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={(v) => onCheckedChange(v === true)}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-1"
        />
        <Label
          htmlFor={id}
          className="block text-base leading-snug font-normal"
        >
          {t("consent")}{" "}
          <a
            href={privacyHref}
            target="_blank"
            rel="noopener"
            className="font-semibold text-brand underline underline-offset-4"
          >
            {t("privacyLink")}
          </a>
        </Label>
      </div>
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

/** Form-level error banner for server responses. */
export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-xl bg-destructive/10 p-3 font-medium text-destructive"
    >
      {message}
    </p>
  );
}
