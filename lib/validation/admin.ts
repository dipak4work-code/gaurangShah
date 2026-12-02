import { z } from "zod";

import { UNITS } from "@/lib/catalog/csv";
import { isGoogleMapsEmbed } from "@/lib/shop/map";

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, { error: "required" })
  .max(80)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, { error: "slug" });

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().default("");

export const variantSchema = z.object({
  id: z.uuid().optional(),
  label: z.string().trim().min(1, { error: "required" }).max(40),
  quantity: z.coerce
    .number<number>()
    .positive({ error: "positive" })
    .max(100_000),
  unit: z.enum(UNITS),
  price: z.coerce.number<number>().min(0, { error: "price" }).max(10_000_000),
  inStock: z.boolean(),
});
export type VariantInput = z.input<typeof variantSchema>;

export const productSchema = z
  .object({
    id: z.uuid().optional(),
    slug,
    categoryId: z.uuid({ error: "required" }),
    brand: optionalText(60),
    nameEn: z.string().trim().min(1, { error: "required" }).max(120),
    nameGu: optionalText(120),
    descriptionEn: optionalText(2000),
    descriptionGu: optionalText(2000),
    isFeatured: z.boolean(),
    isActive: z.boolean(),
    variants: z.array(variantSchema).min(1, { error: "needVariant" }).max(30),
  })
  .superRefine((p, ctx) => {
    const seen = new Set<string>();
    p.variants.forEach((v, i) => {
      const key = v.label.trim().toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["variants", i, "label"],
          message: "duplicateLabel",
        });
      }
      seen.add(key);
    });
  });
export type ProductInput = z.input<typeof productSchema>;
export type ProductValues = z.output<typeof productSchema>;

export const quickUpdateSchema = z
  .object({
    id: z.uuid(),
    price: z.number().min(0).max(10_000_000).optional(),
    inStock: z.boolean().optional(),
  })
  .refine((v) => v.price !== undefined || v.inStock !== undefined);

export const categorySchema = z.object({
  id: z.uuid().optional(),
  slug,
  nameEn: z.string().trim().min(1, { error: "required" }).max(60),
  nameGu: optionalText(60),
  icon: z.string().trim().max(40).optional().default(""),
});
export type CategoryInput = z.input<typeof categorySchema>;

// ---------------------------------------------------------------------------
// Milestone 5: enquiries, offers, reminders, shop settings
// ---------------------------------------------------------------------------

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "required" });

export const enquiryUpdateSchema = z.object({
  id: z.uuid(),
  status: z.enum(["new", "contacted", "closed"]).optional(),
  ownerNote: z.string().trim().max(1000).optional(),
});

export const offerSchema = z
  .object({
    id: z.uuid().optional(),
    titleEn: z.string().trim().min(1, { error: "required" }).max(120),
    titleGu: optionalText(120),
    imagePath: z
      .string()
      .regex(/^offers\/[0-9a-f-]{36}\.(webp|jpe?g|png)$/i)
      .nullable()
      .default(null),
    linkType: z.enum(["none", "product", "category"]),
    linkId: z.uuid().nullable().default(null),
    startDate: isoDate,
    endDate: isoDate,
    isActive: z.boolean(),
  })
  .superRefine((o, ctx) => {
    if (o.endDate < o.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "endBeforeStart",
      });
    }
    if (o.linkType !== "none" && !o.linkId) {
      ctx.addIssue({ code: "custom", path: ["linkId"], message: "pickTarget" });
    }
  });
export type OfferInput = z.input<typeof offerSchema>;
export type OfferValues = z.output<typeof offerSchema>;

export const reminderSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(1, { error: "required" }).max(120),
  amount: z.coerce
    .number<number>()
    .min(0, { error: "invalidNumber" })
    .max(100_000_000),
  dueDate: isoDate,
  note: optionalText(500),
});
export type ReminderInput = z.input<typeof reminderSchema>;
export type ReminderValues = z.output<typeof reminderSchema>;

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "invalidTime" });
const dayHours = z
  .object({ closed: z.boolean(), open: time, close: time })
  .refine((d) => d.closed || d.open !== d.close, {
    error: "invalidTime",
    path: ["close"],
  });

const optionalEmail = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === "" || z.email().safeParse(v).success, {
    error: "invalidEmail",
  })
  .default("");

/** Optional decimal coordinate typed as text; "" stays "" (not set). */
const coordinate = (limit: number) =>
  z
    .string()
    .trim()
    .default("")
    .refine(
      (v) =>
        v === "" ||
        (Number.isFinite(Number(v)) && Math.abs(Number(v)) <= limit),
      {
        error: "invalidNumber",
      },
    )
    .transform((v) => (v === "" ? ("" as const) : Number(v)));

export const settingsSchema = z.object({
  shopNameEn: z.string().trim().min(1, { error: "required" }).max(80),
  shopNameGu: optionalText(80),
  logoPath: z
    .string()
    .regex(/^branding\/[0-9a-f-]{36}\.(webp|jpe?g|png)$/i)
    .nullable()
    .default(null),
  addressEn: optionalText(300),
  addressGu: optionalText(300),
  phone: optionalText(30),
  whatsappNumber: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ""))
    .pipe(z.string().regex(/^(\d{10,15})?$/, { error: "invalidWhatsapp" })),
  email: optionalEmail,
  notificationEmail: optionalEmail,
  workingHours: z.object({
    mon: dayHours,
    tue: dayHours,
    wed: dayHours,
    thu: dayHours,
    fri: dayHours,
    sat: dayHours,
    sun: dayHours,
  }),
  mapEmbedUrl: z
    .string()
    .trim()
    .max(2000)
    .refine((v) => v === "" || isGoogleMapsEmbed(v), { error: "invalidMap" })
    .default(""),
  mapLat: coordinate(90),
  mapLng: coordinate(180),
  fssaiNumber: optionalText(30),
  gstin: optionalText(20),
  aboutEn: optionalText(3000),
  aboutGu: optionalText(3000),
});
export type SettingsInput = z.input<typeof settingsSchema>;
export type SettingsValues = z.output<typeof settingsSchema>;
