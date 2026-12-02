import { ListChecksIcon, MessageSquareTextIcon } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { EnquiryStatusBadge } from "@/components/admin/enquiry-status-badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getAdminEnquiries } from "@/lib/data/admin-ops";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.enquiries");
  return { title: t("title") };
}

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";
const STATUSES = ["new", "contacted", "closed"] as const;
const TYPES = ["single", "list"] as const;

const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));

export default async function EnquiriesPage({
  searchParams,
}: PageProps<"/[locale]/admin/enquiries">) {
  const sp = await searchParams;
  const status = (STATUSES as readonly string[]).includes(one(sp.status))
    ? (one(sp.status) as (typeof STATUSES)[number])
    : "";
  const type = (TYPES as readonly string[]).includes(one(sp.type))
    ? (one(sp.type) as (typeof TYPES)[number])
    : "";
  const filters = {
    status,
    type,
    from: one(sp.from),
    to: one(sp.to),
    q: one(sp.q),
  } as const;
  const [t, enquiries] = await Promise.all([
    getTranslations("Admin.enquiries"),
    getAdminEnquiries(filters),
  ]);

  const statusLabel = {
    new: t("statusNew"),
    contacted: t("statusContacted"),
    closed: t("statusClosed"),
  };
  const field =
    "h-11 w-full rounded-xl border border-input bg-background px-3 text-base";

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("title")}</h1>

      <form
        method="get"
        className="grid grid-cols-2 gap-2 rounded-2xl bg-card p-3 shadow-card md:grid-cols-6"
      >
        <label className="col-span-2 md:col-span-2">
          <span className="sr-only">{t("search")}</span>
          <input
            name="q"
            type="search"
            defaultValue={filters.q}
            placeholder={t("search")}
            className={field}
          />
        </label>
        <label>
          <span className="sr-only">{t("status")}</span>
          <select name="status" defaultValue={status} className={field}>
            <option value="">{`${t("status")}: ${t("all")}`}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">{t("type")}</span>
          <select name="type" defaultValue={type} className={field}>
            <option value="">{`${t("type")}: ${t("all")}`}</option>
            <option value="single">{t("typeSingle")}</option>
            <option value="list">{t("typeList")}</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="block text-muted-foreground">{t("from")}</span>
          <input
            name="from"
            type="date"
            defaultValue={filters.from}
            className={field}
          />
        </label>
        <label className="text-sm">
          <span className="block text-muted-foreground">{t("to")}</span>
          <input
            name="to"
            type="date"
            defaultValue={filters.to}
            className={field}
          />
        </label>
        <div className="col-span-2 flex gap-2 md:col-span-6">
          <Button type="submit">{t("apply")}</Button>
          <Button asChild variant="ghost">
            <Link href="/admin/enquiries">{t("clear")}</Link>
          </Button>
        </div>
      </form>

      <p className="text-sm text-muted-foreground" role="status">
        {t("count", { count: enquiries.length })}
      </p>

      {enquiries.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center shadow-card">
          {t("empty")}
        </p>
      ) : (
        <ul className="space-y-2">
          {enquiries.map((e) => {
            const Icon =
              e.type === "list" ? ListChecksIcon : MessageSquareTextIcon;
            return (
              <li key={e.id}>
                <Link
                  href={`/admin/enquiries/${e.id}`}
                  className={`flex gap-3 rounded-2xl bg-card p-3 shadow-card hover:bg-secondary ${e.status === "new" ? "border-l-4 border-saffron" : ""}`}
                >
                  <Icon
                    aria-hidden
                    className="mt-1 size-5 shrink-0 text-brand"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2">
                      <span className="font-semibold">{e.customerName}</span>
                      <span className="text-sm text-muted-foreground">
                        #{e.ref}
                      </span>
                    </span>
                    <span className="block text-sm">
                      {e.mobile} · {dateTime(e.createdAt)} ·{" "}
                      {e.type === "list"
                        ? t("itemsCount", { count: e.itemCount })
                        : t("typeSingle")}
                    </span>
                    {e.preview && (
                      <span className="block truncate text-sm text-muted-foreground">
                        {e.preview}
                      </span>
                    )}
                  </span>
                  <EnquiryStatusBadge
                    status={e.status}
                    label={statusLabel[e.status]}
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
