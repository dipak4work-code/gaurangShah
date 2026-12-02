import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { LoginForm } from "@/components/admin/auth-forms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.login");
  return { title: t("title") };
}

async function Form({
  searchParams,
}: {
  searchParams: PageProps<"/[locale]/admin/login">["searchParams"];
}) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : null;
  return <LoginForm next={next} notAdmin={sp.error === "not-admin"} />;
}

export default async function LoginPage({
  searchParams,
}: PageProps<"/[locale]/admin/login">) {
  const t = await getTranslations("Admin.login");
  return (
    <>
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <Suspense>
        <Form searchParams={searchParams} />
      </Suspense>
    </>
  );
}
