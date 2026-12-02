"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";

import {
  getAllProducts,
  getCategories,
  type Product,
  type Variant,
} from "@/lib/data/catalog";
import { getShopSettings } from "@/lib/data/shop-settings";
import { buildEnquiryEmail } from "@/lib/email/enquiry-email";
import { sendEmail } from "@/lib/email/send";
import { siteUrl } from "@/lib/format";
import { pick } from "@/lib/i18n/localize";
import { enquiryLimit, rateKey, takeRateLimit } from "@/lib/server/rate-limit";
import { verifyTurnstile } from "@/lib/server/turnstile";
import { createServiceClient } from "@/lib/supabase/admin";
import {
  fieldErrors,
  type FormErrorKey,
  listEnquiryPayload,
  type ListEnquiryPayload,
  singleEnquiryPayload,
  type SingleEnquiryPayload,
} from "@/lib/validation/enquiry";
import {
  buildListMessage,
  buildProductEnquiryMessage,
  buildWaLink,
} from "@/lib/whatsapp";

export type EnquiryResult =
  | { ok: true; ref: number; waUrl: string | null }
  | {
      ok: false;
      error:
        "validation" | "captcha" | "rateLimited" | "unavailable" | "server";
      fieldErrors?: Record<string, FormErrorKey>;
    };

async function clientIp(): Promise<string | null> {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    null
  );
}

/** Turnstile, then rate limit (per mobile and per IP). Null = allowed. */
async function guard(
  token: string,
  mobile: string,
): Promise<EnquiryResult | null> {
  const ip = await clientIp();
  if (!(await verifyTurnstile(token, ip)))
    return { ok: false, error: "captcha" };

  const keys = [rateKey("mobile", mobile)];
  if (ip) keys.push(rateKey("ip", ip));
  if (!(await takeRateLimit(createServiceClient(), keys, enquiryLimit()))) {
    return { ok: false, error: "rateLimited" };
  }
  return null;
}

type ItemRow = {
  product_id: string;
  variant_id: string | null;
  product_name: string;
  variant_label: string | null;
  qty: number;
  price: number | null;
};

async function saveEnquiry(
  enquiry: {
    type: "single" | "list";
    customer_name: string;
    mobile: string;
    message: string;
    locale: "gu" | "en";
  },
  items: ItemRow[],
): Promise<{ id: string; ref: number }> {
  const db = createServiceClient();
  const { data, error } = await db.rpc("create_enquiry", {
    p_enquiry: { ...enquiry, consent: true },
    p_items: items,
  });
  if (error || !data?.[0])
    throw new Error(`create_enquiry: ${error?.message ?? "no row"}`);
  return data[0];
}

/** Email the owner after the response is sent (never blocks or fails the customer). */
function notifyOwner(
  input: Parameters<typeof buildEnquiryEmail>[0],
  enquiryId: string,
) {
  after(async () => {
    const { data } = await createServiceClient()
      .from("shop_settings")
      .select("notification_email")
      .maybeSingle();
    const to = data?.notification_email;
    if (!to) {
      console.warn(
        `[enquiry] no notification_email set – enquiry ${enquiryId} not emailed`,
      );
      return;
    }
    await sendEmail({ to, ...buildEnquiryEmail(input) });
  });
}

function findVariant(products: Product[], variantId: string) {
  for (const product of products) {
    const variant = product.variants.find((v) => v.id === variantId);
    if (variant) return { product, variant };
  }
  return null;
}

/** Single-product enquiry (or a general one from the Contact page). */
export async function submitEnquiry(
  payload: SingleEnquiryPayload,
): Promise<EnquiryResult> {
  const parsed = singleEnquiryPayload.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: "validation",
      fieldErrors: fieldErrors(parsed.error),
    };
  }
  const input = parsed.data;

  try {
    const blocked = await guard(input.turnstileToken, input.mobile);
    if (blocked) return blocked;

    const products = await getAllProducts();
    let product: Product | null = null;
    let variant: Variant | null = null;
    if (input.variantId) {
      const found = findVariant(products, input.variantId);
      if (!found) return { ok: false, error: "unavailable" };
      ({ product, variant } = found);
    } else if (input.productId) {
      product = products.find((p) => p.id === input.productId) ?? null;
      if (!product) return { ok: false, error: "unavailable" };
    }

    const items: ItemRow[] = product
      ? [
          {
            product_id: product.id,
            variant_id: variant?.id ?? null,
            product_name: product.nameEn,
            variant_label: variant?.label ?? null,
            qty: input.qty,
            price: variant?.price ?? null,
          },
        ]
      : [];

    const { id, ref } = await saveEnquiry(
      {
        type: "single",
        customer_name: input.name,
        mobile: input.mobile,
        message: input.message,
        locale: input.locale,
      },
      items,
    );

    const shop = await getShopSettings();
    notifyOwner(
      {
        ref,
        type: "single",
        customerName: input.name,
        mobile: input.mobile,
        message: input.message || null,
        locale: input.locale,
        items: items.map((i) => ({
          name: i.product_name,
          label: i.variant_label,
          qty: i.qty,
          price: i.price,
        })),
        adminUrl: siteUrl(`/en/admin/enquiries/${id}`),
        shopName: shop.shopName.en,
      },
      id,
    );

    const message = buildProductEnquiryMessage(
      product
        ? { name: pick(input.locale, product.nameEn, product.nameGu) }
        : null,
      variant,
      input.locale,
      { qty: input.qty, message: input.message, ref },
    );
    return {
      ok: true,
      ref,
      waUrl: shop.whatsappNumber
        ? buildWaLink(shop.whatsappNumber, message)
        : null,
    };
  } catch (err) {
    console.error("[enquiry] submitEnquiry failed", err);
    return { ok: false, error: "server" };
  }
}

/** "Send list on WhatsApp": saves the list as an enquiry of type "list". */
export async function submitList(
  payload: ListEnquiryPayload,
): Promise<EnquiryResult> {
  const parsed = listEnquiryPayload.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: "validation",
      fieldErrors: fieldErrors(parsed.error),
    };
  }
  const input = parsed.data;

  try {
    const blocked = await guard(input.turnstileToken, input.mobile);
    if (blocked) return blocked;

    // Merge duplicate sizes and drop anything no longer in the public catalog.
    const qtyByVariant = new Map<string, number>();
    for (const it of input.items) {
      qtyByVariant.set(
        it.variantId,
        Math.min(99, (qtyByVariant.get(it.variantId) ?? 0) + it.qty),
      );
    }
    const products = await getAllProducts();
    const lines = [...qtyByVariant]
      .map(([variantId, qty]) => ({
        found: findVariant(products, variantId),
        qty,
      }))
      .filter(
        (
          l,
        ): l is {
          found: NonNullable<ReturnType<typeof findVariant>>;
          qty: number;
        } => !!l.found,
      );
    if (lines.length === 0) return { ok: false, error: "unavailable" };

    const items: ItemRow[] = lines.map(
      ({ found: { product, variant }, qty }) => ({
        product_id: product.id,
        variant_id: variant.id,
        product_name: product.nameEn,
        variant_label: variant.label,
        qty,
        price: variant.price,
      }),
    );

    const { id, ref } = await saveEnquiry(
      {
        type: "list",
        customer_name: input.name,
        mobile: input.mobile,
        message: "",
        locale: input.locale,
      },
      items,
    );

    const shop = await getShopSettings();
    notifyOwner(
      {
        ref,
        type: "list",
        customerName: input.name,
        mobile: input.mobile,
        message: null,
        locale: input.locale,
        items: items.map((i) => ({
          name: i.product_name,
          label: i.variant_label,
          qty: i.qty,
          price: i.price,
        })),
        adminUrl: siteUrl(`/en/admin/enquiries/${id}`),
        shopName: shop.shopName.en,
      },
      id,
    );

    const message = buildListMessage(
      lines.map(({ found: { product, variant }, qty }) => ({
        name: pick(input.locale, product.nameEn, product.nameGu),
        label: variant.label,
        qty,
      })),
      { name: input.name, mobile: input.mobile },
      input.locale,
      ref,
    );
    return {
      ok: true,
      ref,
      waUrl: shop.whatsappNumber
        ? buildWaLink(shop.whatsappNumber, message)
        : null,
    };
  } catch (err) {
    console.error("[enquiry] submitList failed", err);
    return { ok: false, error: "server" };
  }
}

export type ListItemStatus = {
  productId: string;
  slug: string;
  nameEn: string;
  nameGu: string | null;
  label: string;
  price: number;
  inStock: boolean;
  imageUrl: string | null;
  icon: string | null;
  category: {
    slug: string;
    nameEn: string;
    nameGu: string | null;
    sortOrder: number;
  } | null;
};

/**
 * Current catalog data for the variants in a visitor's My List (public data
 * only). Missing keys = removed/hidden products.
 */
export async function getListStatus(
  variantIds: string[],
): Promise<Record<string, ListItemStatus>> {
  const ids = z.array(z.uuid()).max(200).safeParse(variantIds);
  if (!ids.success) return {};
  const [products, categories] = await Promise.all([
    getAllProducts(),
    getCategories(),
  ]);
  const out: Record<string, ListItemStatus> = {};
  for (const id of ids.data) {
    const found = findVariant(products, id);
    if (!found) continue;
    const { product, variant } = found;
    const category = categories.find((c) => c.id === product.categoryId);
    out[id] = {
      productId: product.id,
      slug: product.slug,
      nameEn: product.nameEn,
      nameGu: product.nameGu,
      label: variant.label,
      price: variant.price,
      inStock: variant.inStock,
      imageUrl: product.images[0] ?? null,
      icon: category?.icon ?? null,
      category: category
        ? {
            slug: category.slug,
            nameEn: category.nameEn,
            nameGu: category.nameGu,
            sortOrder: category.sortOrder,
          }
        : null,
    };
  }
  return out;
}
