import { z } from "zod";

/**
 * Shared by the client forms (react-hook-form) and the Server Actions.
 * Error messages are message KEYS under the "Form.errors" namespace, so the
 * client shows them in the visitor's language.
 */

export type FormErrorKey =
  | "nameRequired"
  | "nameTooLong"
  | "mobileInvalid"
  | "messageTooLong"
  | "consentRequired"
  | "captchaRequired"
  | "listEmpty"
  | "invalid";

/** "+91 98765 43210", "098765-43210", "9876543210" → "9876543210". */
export function normalizeMobile(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

export const customerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "nameRequired" })
    .max(80, { error: "nameTooLong" }),
  mobile: z
    .string()
    .transform(normalizeMobile)
    .pipe(z.string().regex(/^[6-9]\d{9}$/, { error: "mobileInvalid" })),
  consent: z.boolean().refine((v) => v, { error: "consentRequired" }),
});

export const enquiryFormSchema = customerSchema.extend({
  message: z
    .string()
    .trim()
    .max(1000, { error: "messageTooLong" })
    .optional()
    .default(""),
});
export type EnquiryFormInput = z.input<typeof enquiryFormSchema>;
export type EnquiryFormValues = z.output<typeof enquiryFormSchema>;

export const listFormSchema = customerSchema;
export type ListFormInput = z.input<typeof listFormSchema>;
export type ListFormValues = z.output<typeof listFormSchema>;

const locale = z.enum(["gu", "en"]);
const turnstileToken = z
  .string()
  .min(1, { error: "captchaRequired" })
  .max(2048);

/** Server Action payload: single-product (or general) enquiry. */
export const singleEnquiryPayload = enquiryFormSchema.extend({
  locale,
  turnstileToken,
  productId: z.uuid().nullable().default(null),
  variantId: z.uuid().nullable().default(null),
  qty: z.number().int().min(1).max(99).default(1),
});
export type SingleEnquiryPayload = z.input<typeof singleEnquiryPayload>;

/** Server Action payload: the whole My List. */
export const listEnquiryPayload = listFormSchema.extend({
  locale,
  turnstileToken,
  items: z
    .array(
      z.object({ variantId: z.uuid(), qty: z.number().int().min(1).max(99) }),
    )
    .min(1, { error: "listEmpty" })
    .max(100),
});
export type ListEnquiryPayload = z.input<typeof listEnquiryPayload>;

/** { field: errorKey } from a failed safeParse, first issue per field. */
export function fieldErrors(error: z.ZodError): Record<string, FormErrorKey> {
  const out: Record<string, FormErrorKey> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!(key in out)) {
      out[key] = (
        KNOWN_KEYS.has(issue.message) ? issue.message : "invalid"
      ) as FormErrorKey;
    }
  }
  return out;
}

const KNOWN_KEYS = new Set<string>([
  "nameRequired",
  "nameTooLong",
  "mobileInvalid",
  "messageTooLong",
  "consentRequired",
  "captchaRequired",
  "listEmpty",
]);
