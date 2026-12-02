import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ResetPasswordForm } from "@/components/admin/auth-forms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.reset");
  return { title: t("title") };
}

// Reached from the email link (the proxy requires the recovery session).
export default async function ResetPasswordPage() {
  const t = await getTranslations("Admin.reset");
  return (
    <>
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <ResetPasswordForm />
    </>
  );
}
