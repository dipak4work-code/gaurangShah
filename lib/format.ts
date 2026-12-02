const SHOP_TZ = "Asia/Kolkata";

/** ₹1,250 / ₹85.50 – Indian grouping, no decimals for whole rupees. */
export function formatPrice(amount: number, locale: string): string {
  return new Intl.NumberFormat(`${locale}-IN`, {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** 30 Nov 2026 (shop time zone). Accepts an ISO timestamp or YYYY-MM-DD. */
export function formatDate(value: string, locale: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00+05:30`)
    : new Date(value);
  return new Intl.DateTimeFormat(`${locale}-IN`, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: SHOP_TZ,
  }).format(date);
}

/** Absolute public URL for a path such as "/gu/products/toor-dal". */
export function siteUrl(path: string): string {
  const base = (
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ).replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
