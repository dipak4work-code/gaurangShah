import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MyList } from "@/components/list/my-list";
import { PageHeader } from "@/components/layout/page-header";
import { seo } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("List");
  return seo({ path: "/list", title: t("title"), noindex: true });
}

export default async function ListPage() {
  const t = await getTranslations("List");
  return (
    <div className="mx-auto max-w-6xl px-4 pb-8">
      <PageHeader title={t("title")} intro={t("intro")} />
      <MyList />
    </div>
  );
}
