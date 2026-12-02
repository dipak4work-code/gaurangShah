import { MessageCircleIcon, PhoneIcon } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { EnquiryActions } from "@/components/admin/enquiry-actions";
import { EnquiryStatusBadge } from "@/components/admin/enquiry-status-badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { getAdminEnquiry } from "@/lib/data/admin-ops";
import { getShopSettings } from "@/lib/data/shop-settings";
import { formatPrice } from "@/lib/format";
import { buildWaLink } from "@/lib/whatsapp";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.enquiries");
  return { title: t("title") };
}

const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));

export default async function EnquiryDetailPage({
  params,
}: PageProps<"/[locale]/admin/enquiries/[id]">) {
  const { id } = await params;
  const admin = await requireAdmin(await getLocale());
  const [t, enquiry, shop] = await Promise.all([
    getTranslations("Admin.enquiries"),
    getAdminEnquiry(id),
    getShopSettings(),
  ]);
  if (!enquiry) notFound();

  const statusLabel = {
    new: t("statusNew"),
    contacted: t("statusContacted"),
    closed: t("statusClosed"),
  };
  // Reply in the language the customer used on the website.
  const greeting =
    enquiry.locale === "gu"
      ? t("replyGreetingGu", {
          name: enquiry.customerName,
          ref: enquiry.ref,
          shop: shop.shopName.gu,
        })
      : t("replyGreeting", {
          name: enquiry.customerName,
          ref: enquiry.ref,
          shop: shop.shopName.en,
        });
  const waReply = buildWaLink(`91${enquiry.mobile}`, greeting);
  const total = enquiry.items.reduce(
    (sum, i) => sum + (i.price ?? 0) * i.qty,
    0,
  );

  return (
    <div className="space-y-4">
      <Link
        href="/admin/enquiries"
        className="inline-flex min-h-11 items-center text-brand underline-offset-4 hover:underline"
      >
        ← {t("back")}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">
          {t("detailTitle", {
            type: enquiry.type === "list" ? t("typeList") : t("typeSingle"),
            ref: enquiry.ref,
          })}
        </h1>
        <EnquiryStatusBadge
          status={enquiry.status}
          label={statusLabel[enquiry.status]}
        />
      </div>

      <section className="space-y-3 rounded-2xl bg-card p-4 shadow-card">
        <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
          <dt className="text-muted-foreground">{t("customer")}</dt>
          <dd className="font-semibold">{enquiry.customerName}</dd>
          <dt className="text-muted-foreground">{t("mobile")}</dt>
          <dd className="font-semibold">{enquiry.mobile}</dd>
          <dt className="text-muted-foreground">{t("received")}</dt>
          <dd>{dateTime(enquiry.createdAt)}</dd>
          <dt className="text-muted-foreground">{t("language")}</dt>
          <dd>{enquiry.locale === "gu" ? t("gujarati") : t("english")}</dd>
          <dt className="text-muted-foreground">{t("consentAt")}</dt>
          <dd>{dateTime(enquiry.consentAt)}</dd>
        </dl>
        <div className="flex flex-wrap gap-2">
          <Button
            asChild
            size="lg"
            className="bg-whatsapp text-whatsapp-ink hover:bg-whatsapp/85"
          >
            <a href={waReply} target="_blank" rel="noopener noreferrer">
              <MessageCircleIcon aria-hidden data-icon="inline-start" />
              {t("replyWhatsApp")}
            </a>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href={`tel:+91${enquiry.mobile}`}>
              <PhoneIcon aria-hidden data-icon="inline-start" />
              {t("call")}
            </a>
          </Button>
        </div>
      </section>

      {enquiry.message && (
        <section className="rounded-2xl bg-card p-4 shadow-card">
          <h2 className="mb-1 font-bold">{t("message")}</h2>
          <p className="whitespace-pre-line">{enquiry.message}</p>
        </section>
      )}

      {enquiry.items.length > 0 && (
        <section className="rounded-2xl bg-card p-4 shadow-card">
          <h2 className="mb-2 font-bold">{t("items")}</h2>
          <table className="w-full text-left">
            <thead className="text-sm text-muted-foreground">
              <tr>
                <th scope="col" className="py-1">
                  {t("items")}
                </th>
                <th scope="col" className="py-1 text-right">
                  {t("qty")}
                </th>
                <th
                  scope="col"
                  className="hidden py-1 text-right sm:table-cell"
                >
                  {t("priceThen")}
                </th>
                <th scope="col" className="py-1 text-right">
                  {t("lineTotal")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {enquiry.items.map((i) => (
                <tr key={i.id}>
                  <td className="py-2 pr-2">
                    {i.productId ? (
                      <Link
                        href={`/admin/products/${i.productId}`}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {i.productName}
                      </Link>
                    ) : (
                      <span className="font-medium">
                        {i.productName}{" "}
                        <span className="text-sm text-muted-foreground">
                          {t("productRemoved")}
                        </span>
                      </span>
                    )}
                    {i.label && (
                      <span className="text-muted-foreground">
                        {" "}
                        · {i.label}
                      </span>
                    )}
                  </td>
                  <td className="py-2 text-right tabular-nums">{i.qty}</td>
                  <td className="hidden py-2 text-right tabular-nums sm:table-cell">
                    {i.price === null ? "–" : formatPrice(i.price, "en")}
                  </td>
                  <td className="py-2 text-right font-semibold tabular-nums">
                    {i.price === null
                      ? "–"
                      : formatPrice(i.price * i.qty, "en")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {enquiry.items.length > 1 && (
            <p className="mt-2 text-right font-bold">
              {t("approxTotal")}: {formatPrice(total, "en")}
            </p>
          )}
        </section>
      )}

      <EnquiryActions
        id={enquiry.id}
        refNo={enquiry.ref}
        status={enquiry.status}
        note={enquiry.ownerNote ?? ""}
        canDelete={admin.role === "owner"}
      />
    </div>
  );
}
