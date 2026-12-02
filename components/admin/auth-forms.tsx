"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState } from "react";

import {
  type AuthState,
  requestPasswordReset,
  signIn,
  signOut,
  updatePassword,
} from "@/app/actions/auth";
import { FormAlert } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "@/i18n/navigation";

const initial: AuthState = { error: null };

function Field({
  id,
  label,
  ...props
}: { id: string; label: string } & React.ComponentProps<"input">) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-base font-semibold">
        {label}
      </Label>
      <Input id={id} name={id} {...props} />
    </div>
  );
}

export function LoginForm({
  next,
  notAdmin,
}: {
  next: string | null;
  notAdmin: boolean;
}) {
  const t = useTranslations("Admin.login");
  const locale = useLocale();
  const [state, action, pending] = useActionState(signIn, initial);

  if (notAdmin) {
    return (
      <div className="space-y-4">
        <FormAlert message={t("notAdmin")} />
        <form action={signOut}>
          <input type="hidden" name="locale" value={locale} />
          <Button type="submit" variant="outline" className="w-full">
            {t("signOut")}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      {next && <input type="hidden" name="next" value={next} />}
      <Field
        id="email"
        label={t("email")}
        type="email"
        autoComplete="username"
        required
      />
      <Field
        id="password"
        label={t("password")}
        type="password"
        autoComplete="current-password"
        required
      />
      <FormAlert
        message={
          state.error
            ? t(
                state.error as
                  "invalid" | "notAdmin" | "emailRequired" | "passwordRequired",
              )
            : null
        }
      />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? t("submitting") : t("submit")}
      </Button>
      <p className="text-center">
        <Link
          href="/admin/forgot-password"
          className="inline-flex min-h-11 items-center font-medium text-brand underline underline-offset-4"
        >
          {t("forgot")}
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm({ expired }: { expired: boolean }) {
  const t = useTranslations("Admin.forgot");
  const tLogin = useTranslations("Admin.login");
  const tReset = useTranslations("Admin.reset");
  const locale = useLocale();
  const [state, action, pending] = useActionState(
    requestPasswordReset,
    initial,
  );

  if (state.done) {
    return (
      <div className="space-y-4" role="status">
        <p className="rounded-xl bg-secondary p-3 font-medium">{t("sent")}</p>
        <BackToLogin label={t("backToLogin")} />
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      {expired && <FormAlert message={tReset("expired")} />}
      <p className="text-muted-foreground">{t("intro")}</p>
      <input type="hidden" name="locale" value={locale} />
      <Field
        id="email"
        label={tLogin("email")}
        type="email"
        autoComplete="username"
        required
      />
      <FormAlert message={state.error ? tLogin("emailRequired") : null} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {t("submit")}
      </Button>
      <BackToLogin label={t("backToLogin")} />
    </form>
  );
}

export function ResetPasswordForm() {
  const t = useTranslations("Admin.reset");
  const locale = useLocale();
  const [state, action, pending] = useActionState(updatePassword, initial);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <Field
        id="password"
        label={t("password")}
        type="password"
        autoComplete="new-password"
        minLength={10}
        required
      />
      <Field
        id="confirm"
        label={t("confirm")}
        type="password"
        autoComplete="new-password"
        minLength={10}
        required
      />
      <FormAlert
        message={
          state.error
            ? t(state.error as "tooShort" | "mismatch" | "expired")
            : null
        }
      />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}

function BackToLogin({ label }: { label: string }) {
  return (
    <p className="text-center">
      <Link
        href="/admin/login"
        className="inline-flex min-h-11 items-center font-medium text-brand underline underline-offset-4"
      >
        {label}
      </Link>
    </p>
  );
}
