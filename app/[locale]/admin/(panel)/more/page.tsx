import { ExternalLinkIcon } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { SignOutButton } from "@/components/admin/admin-nav";
import { ADMIN_NAV } from "@/components/admin/nav-config";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth/admin";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.nav");
  return { title: t("more") };
}

/** Mobile "More" tab: every admin section + open site + sign out. */
export default async function MorePage() {
  const locale = await getLocale();
  const admin = await requireAdmin(locale);
  const [t, tc] = await Promise.all([
    getTranslations("Admin.nav"),
    getTranslations("Admin.common"),
  ]);
  const items = ADMIN_NAV.filter((i) => admin.role === "owner" || !i.ownerOnly);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("more")}</h1>
      <p className="text-muted-foreground">
        {tc("signedInAs", {
          name: admin.displayName,
          role: admin.role === "owner" ? tc("roleOwner") : tc("roleStaff"),
        })}
      </p>
      <ul className="divide-y rounded-2xl bg-card shadow-card">
        {items.map(({ key, href, icon: Icon }) => (
          <li key={key}>
            <Link
              href={href}
              className="flex min-h-14 items-center gap-3 px-4 font-medium hover:bg-secondary"
            >
              <Icon aria-hidden className="size-5 text-brand" />
              {t(key)}
            </Link>
          </li>
        ))}
        <li>
          <a
            href={`/${locale}`}
            target="_blank"
            rel="noopener"
            className="flex min-h-14 items-center gap-3 px-4 font-medium hover:bg-secondary"
          >
            <ExternalLinkIcon aria-hidden className="size-5 text-brand" />
            {t("openSite")}
          </a>
        </li>
      </ul>
      <div className="rounded-2xl bg-card p-2 shadow-card">
        <SignOutButton />
      </div>
    </div>
  );
}
