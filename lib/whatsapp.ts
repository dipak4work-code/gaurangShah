/**
 * WhatsApp click-to-chat helpers. Pure functions, no side effects (unit-tested).
 * Messages are pre-filled for the customer to send to the shop's number.
 */

type Locale = "gu" | "en" | (string & {});

/** Keep pre-filled messages comfortably within WhatsApp/URL limits. */
export const MAX_MESSAGE_LENGTH = 1500;

/** Strip everything except digits, so "+91 98765-43210" → "919876543210". */
export function normalizeWaNumber(number: string): string {
  return number.replace(/\D/g, "");
}

/** https://wa.me/<number>?text=<encoded message> (text omitted when empty). */
export function buildWaLink(number: string, message?: string): string {
  const base = `https://wa.me/${normalizeWaNumber(number)}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/** Share link without a recipient: WhatsApp asks the user whom to send it to. */
export function buildWaShareLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

const TEXT = {
  en: {
    interested: (item: string) => `Hi, I am interested in ${item}.`,
    general: "Hi, I have a question.",
    listIntro: "Hi, I would like these items:",
    name: "Name",
    mobile: "Mobile",
    enquiry: (ref: number) => `Enquiry #${ref}`,
    more: (n: number, ref: number | null) =>
      `+${n} more ${n === 1 ? "item" : "items"}${ref ? ` (see enquiry #${ref})` : ""}`,
  },
  gu: {
    interested: (item: string) => `નમસ્તે, મને ${item} માં રસ છે.`,
    general: "નમસ્તે, મારે એક પ્રશ્ન પૂછવો છે.",
    listIntro: "નમસ્તે, મારે આ વસ્તુઓ જોઈએ છે:",
    name: "નામ",
    mobile: "મોબાઇલ",
    enquiry: (ref: number) => `પૂછપરછ #${ref}`,
    more: (n: number, ref: number | null) =>
      `+${n} વધુ વસ્તુઓ${ref ? ` (પૂછપરછ #${ref} જુઓ)` : ""}`,
  },
} as const;

const text = (locale: Locale) => (locale === "gu" ? TEXT.gu : TEXT.en);

/**
 * "Hi, I am interested in Toor Dal (1 kg)."
 * Optional extras (qty > 1, the customer's message, enquiry number) go on new lines.
 */
export function buildProductEnquiryMessage(
  product: { name: string } | null,
  variant: { label: string } | null,
  locale: Locale,
  extra: { qty?: number; message?: string | null; ref?: number | null } = {},
): string {
  const t = text(locale);
  let first: string = t.general;
  if (product) {
    const qty = extra.qty && extra.qty > 1 ? ` x ${extra.qty}` : "";
    first = t.interested(
      variant ? `${product.name} (${variant.label})${qty}` : product.name,
    );
  }
  const lines = [first];
  if (extra.message?.trim()) lines.push(extra.message.trim());
  if (extra.ref) lines.push(t.enquiry(extra.ref));
  return clip(lines.join("\n"));
}

export type ListMessageItem = { name: string; label: string; qty: number };

/**
 * Numbered shopping list:
 *   Hi, I would like these items:
 *   1) Toor Dal 1 kg x 2
 *   2) Sunflower Oil 1 L x 1
 *   Name: Ramesh
 *   Mobile: 98XXXXXXXX
 * When it would exceed MAX_MESSAGE_LENGTH, trailing items are replaced with
 * "+N more items (see enquiry #ID)" – the full list is saved in admin.
 */
export function buildListMessage(
  items: ListMessageItem[],
  customer: { name: string; mobile: string },
  locale: Locale,
  ref: number | null = null,
): string {
  const t = text(locale);
  const head = [t.listIntro];
  const tail = [
    `${t.name}: ${customer.name}`,
    `${t.mobile}: ${customer.mobile}`,
  ];
  if (ref) tail.push(t.enquiry(ref));
  const lines = items.map(
    (it, i) => `${i + 1}) ${it.name} ${it.label} x ${it.qty}`,
  );

  const compose = (count: number) => {
    const shown = lines.slice(0, count);
    const hidden = items.length - count;
    const more = hidden > 0 ? [t.more(hidden, ref)] : [];
    return [...head, ...shown, ...more, ...tail].join("\n");
  };

  for (let count = lines.length; count >= 0; count--) {
    const message = compose(count);
    if (message.length <= MAX_MESSAGE_LENGTH) return message;
  }
  return clip(compose(0));
}

function clip(message: string): string {
  return message.length <= MAX_MESSAGE_LENGTH
    ? message
    : `${message.slice(0, MAX_MESSAGE_LENGTH - 1)}…`;
}
