import {
  AlertTriangleIcon,
  BellRingIcon,
  ListChecksIcon,
  MessageSquareTextIcon,
  PackageIcon,
  PlusIcon,
  ZapIcon,
} from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { getDashboardStats } from "@/lib/data/admin";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.dashboard");
  return { title: t("title") };
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
  href,
  tone = "default",
}: {
  icon: typeof PackageIcon;
  label: string;
  value: number;
  hint?: string;
  href: string;
  tone?: "default" | "warn" | "danger";
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex flex-col gap-1 rounded-2xl bg-card p-4 shadow-card transition-colors hover:bg-secondary",
        tone === "warn" && "ring-2 ring-saffron",
        tone === "danger" && "ring-2 ring-destructive",
      )}
    >
      <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Icon aria-hidden className="size-4" />
        {label}
      </span>
      <span className="text-3xl font-bold tabular-nums">{value}</span>
      {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
    </Link>
  );
}

export default async function DashboardPage() {
  const locale = await getLocale();
  const admin = await requireAdmin(locale);
  const t = await getTranslations("Admin.dashboard");
  const stats = await getDashboardStats(admin.role === "owner");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground">
          {t("greeting", { name: admin.displayName })}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          icon={PackageIcon}
          label={t("products")}
          value={stats.products}
          hint={t("activeProducts", { count: stats.activeProducts })}
          href="/admin/products"
        />
        <Stat
          icon={AlertTriangleIcon}
          label={t("outOfStock")}
          value={stats.outOfStock.length}
          hint={t("outOfStockHint", { count: stats.outOfStock.length })}
          href="/admin/quick-update"
          tone={stats.outOfStock.length ? "warn" : "default"}
        />
        <Stat
          icon={MessageSquareTextIcon}
          label={t("newEnquiries")}
          value={stats.newEnquiries}
          href="/admin/enquiries"
          tone={stats.newEnquiries ? "warn" : "default"}
        />
        <Stat
          icon={ListChecksIcon}
          label={t("newLists")}
          value={stats.newLists}
          href="/admin/enquiries"
          tone={stats.newLists ? "warn" : "default"}
        />
        {stats.reminders && (
          <Stat
            icon={BellRingIcon}
            label={t("remindersDue")}
            value={stats.reminders.due}
            hint={t("remindersOverdue", { count: stats.reminders.overdue })}
            href="/admin/reminders"
            tone={
              stats.reminders.overdue
                ? "danger"
                : stats.reminders.due
                  ? "warn"
                  : "default"
            }
          />
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href="/admin/quick-update">
            <ZapIcon aria-hidden data-icon="inline-start" />
            {t("quickUpdateCta")}
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/admin/products/new">
            <PlusIcon aria-hidden data-icon="inline-start" />
            {t("addProduct")}
          </Link>
        </Button>
      </div>

      <section
        aria-labelledby="oos-heading"
        className="rounded-2xl bg-card p-4 shadow-card"
      >
        <h2 id="oos-heading" className="mb-2 text-lg font-bold">
          {t("outOfStockList")}
        </h2>
        {stats.outOfStock.length === 0 ? (
          <p className="text-muted-foreground">{t("allInStock")}</p>
        ) : (
          <ul className="divide-y">
            {stats.outOfStock.map((v) => (
              <li key={`${v.productId}-${v.label}`}>
                <Link
                  href={`/admin/products/${v.productId}`}
                  className="flex min-h-11 items-center justify-between gap-2 hover:underline"
                >
                  <span>{v.name}</span>
                  <span className="text-muted-foreground">{v.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
