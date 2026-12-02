import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ForgotPasswordForm } from "@/components/admin/auth-forms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.forgot");
  return { title: t("title") };
}

async function Form({
  searchParams,
}: {
  searchParams: PageProps<"/[locale]/admin/forgot-password">["searchParams"];
}) {
  const sp = await searchParams;
  return <ForgotPasswordForm expired={sp.error === "expired"} />;
}

export default async function ForgotPasswordPage({
  searchParams,
}: PageProps<"/[locale]/admin/forgot-password">) {
  const t = await getTranslations("Admin.forgot");
  return (
    <>
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <Suspense>
        <Form searchParams={searchParams} />
      </Suspense>
    </>
  );
}
