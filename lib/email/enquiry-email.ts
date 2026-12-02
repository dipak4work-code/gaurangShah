import { formatPrice } from "@/lib/format";

/** Owner notification email for a new enquiry (pure, unit-testable). English. */

export type EnquiryEmailInput = {
  ref: number;
  type: "single" | "list";
  customerName: string;
  mobile: string;
  message: string | null;
  locale: "gu" | "en";
  items: {
    name: string;
    label: string | null;
    qty: number;
    price: number | null;
  }[];
  adminUrl: string;
  shopName: string;
};

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

const rupees = (n: number) => formatPrice(n, "en");

export function buildEnquiryEmail(e: EnquiryEmailInput): {
  subject: string;
  text: string;
  html: string;
} {
  const kind = e.type === "list" ? "Shopping list" : "Enquiry";
  const subject = `New ${kind.toLowerCase()} #${e.ref} from ${e.customerName}`;
  const waChat = `https://wa.me/91${e.mobile}`;
  const total = e.items.reduce((sum, i) => sum + (i.price ?? 0) * i.qty, 0);

  const itemLines = e.items.map(
    (i, n) =>
      `${n + 1}) ${i.name}${i.label ? ` ${i.label}` : ""} x ${i.qty}${i.price !== null ? ` (${rupees(i.price)} each)` : ""}`,
  );

  const text = [
    `${kind} #${e.ref} – ${e.shopName}`,
    "",
    `Name: ${e.customerName}`,
    `Mobile: ${e.mobile}`,
    `Language: ${e.locale === "gu" ? "Gujarati" : "English"}`,
    ...(e.message ? ["", "Message:", e.message] : []),
    ...(itemLines.length ? ["", "Items:", ...itemLines] : []),
    ...(e.items.length > 1 && total > 0
      ? [`Approximate total: ${rupees(total)}`]
      : []),
    "",
    `Reply on WhatsApp: ${waChat}`,
    `Open in admin: ${e.adminUrl}`,
  ].join("\n");

  const rows = e.items
    .map(
      (i) =>
        `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee">${esc(i.name)}${i.label ? ` <b>${esc(i.label)}</b>` : ""}</td>` +
        `<td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:right">x ${i.qty}</td>` +
        `<td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:right">${i.price !== null ? rupees(i.price) : "–"}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#1e1e1e;background:#faf7f2;padding:16px">
<div style="max-width:560px;margin:auto;background:#fff;border-radius:12px;padding:20px">
<h2 style="color:#1f6f43;margin:0 0 12px">${esc(kind)} #${e.ref}</h2>
<p style="margin:4px 0"><b>Name:</b> ${esc(e.customerName)}</p>
<p style="margin:4px 0"><b>Mobile:</b> <a href="tel:+91${esc(e.mobile)}">${esc(e.mobile)}</a></p>
<p style="margin:4px 0"><b>Language:</b> ${e.locale === "gu" ? "Gujarati" : "English"}</p>
${e.message ? `<p style="margin:12px 0 4px"><b>Message:</b></p><p style="margin:0;white-space:pre-line">${esc(e.message)}</p>` : ""}
${rows ? `<table style="width:100%;border-collapse:collapse;margin-top:12px">${rows}</table>` : ""}
${e.items.length > 1 && total > 0 ? `<p style="text-align:right;margin:8px 0"><b>Approximate total:</b> ${rupees(total)}</p>` : ""}
<p style="margin-top:20px">
<a href="${esc(waChat)}" style="background:#25d366;color:#0b3d20;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:bold">Reply on WhatsApp</a>
&nbsp; <a href="${esc(e.adminUrl)}" style="color:#1f6f43">Open in admin</a></p>
</div></body></html>`;

  return { subject, text, html };
}
