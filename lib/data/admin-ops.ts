import "server-only";

import type { Database } from "@/lib/supabase/database.types";
import { createSessionClient } from "@/lib/supabase/server";

import { parseWorkingHours } from "./shop-settings";
import { publicImageUrl } from "./storage";

/** Admin reads for enquiries, offers, reminders and settings (session + RLS, uncached). */

type EnquiryStatus = Database["public"]["Enums"]["enquiry_status"];
type EnquiryType = Database["public"]["Enums"]["enquiry_type"];

export type EnquiryFilters = {
  status?: EnquiryStatus | "";
  type?: EnquiryType | "";
  from?: string;
  to?: string;
  q?: string;
};

export type EnquirySummary = {
  id: string;
  ref: number;
  type: EnquiryType;
  status: EnquiryStatus;
  customerName: string;
  mobile: string;
  createdAt: string;
  itemCount: number;
  preview: string;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function getAdminEnquiries(
  f: EnquiryFilters,
): Promise<EnquirySummary[]> {
  const db = await createSessionClient();
  let query = db
    .from("enquiries")
    .select(
      "id, ref, type, status, customer_name, mobile, message, created_at, enquiry_items(product_name_snapshot, variant_label_snapshot, qty)",
    )
    .order("created_at", { ascending: false })
    .limit(200);
  if (f.status) query = query.eq("status", f.status);
  if (f.type) query = query.eq("type", f.type);
  // Dates are India-local days.
  if (f.from && DATE.test(f.from))
    query = query.gte("created_at", `${f.from}T00:00:00+05:30`);
  if (f.to && DATE.test(f.to))
    query = query.lte("created_at", `${f.to}T23:59:59.999+05:30`);
  // Strip characters with meaning in PostgREST filters / LIKE patterns.
  const q = f.q?.replace(/[%_,()*\\]/g, "").trim();
  if (q) {
    // Only digits/spaces/+/- → mobile search; anything else → name search.
    const isPhone = /^[\d\s+-]+$/.test(q) && q.replace(/\D/g, "").length >= 4;
    query = isPhone
      ? query.ilike("mobile", `%${q.replace(/\D/g, "").slice(-10)}%`)
      : query.ilike("customer_name", `%${q}%`);
  }
  const { data, error } = await query;
  if (error) throw new Error(`getAdminEnquiries: ${error.message}`);

  return data.map((e) => ({
    id: e.id,
    ref: e.ref,
    type: e.type,
    status: e.status,
    customerName: e.customer_name,
    mobile: e.mobile,
    createdAt: e.created_at,
    itemCount: e.enquiry_items.length,
    preview:
      e.enquiry_items
        .slice(0, 3)
        .map(
          (i) =>
            `${i.product_name_snapshot}${i.variant_label_snapshot ? ` ${i.variant_label_snapshot}` : ""} x${i.qty}`,
        )
        .join(", ") ||
      (e.message ?? ""),
  }));
}

export type EnquiryDetail = {
  id: string;
  ref: number;
  type: EnquiryType;
  status: EnquiryStatus;
  customerName: string;
  mobile: string;
  message: string | null;
  locale: "gu" | "en";
  consentAt: string;
  createdAt: string;
  ownerNote: string | null;
  items: {
    id: string;
    productId: string | null;
    productName: string;
    label: string | null;
    qty: number;
    price: number | null;
  }[];
};

export async function getAdminEnquiry(
  id: string,
): Promise<EnquiryDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await createSessionClient();
  const { data, error } = await db
    .from("enquiries")
    .select(
      "id, ref, type, status, customer_name, mobile, message, locale, consent_at, created_at, owner_note, enquiry_items(id, product_id, product_name_snapshot, variant_label_snapshot, qty, price_snapshot)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`getAdminEnquiry: ${error.message}`);
  if (!data) return null;
  return {
    id: data.id,
    ref: data.ref,
    type: data.type,
    status: data.status,
    customerName: data.customer_name,
    mobile: data.mobile,
    message: data.message,
    locale: data.locale === "en" ? "en" : "gu",
    consentAt: data.consent_at,
    createdAt: data.created_at,
    ownerNote: data.owner_note,
    items: data.enquiry_items.map((i) => ({
      id: i.id,
      productId: i.product_id,
      productName: i.product_name_snapshot,
      label: i.variant_label_snapshot,
      qty: i.qty,
      price: i.price_snapshot === null ? null : Number(i.price_snapshot),
    })),
  };
}

export type AdminOffer = {
  id: string;
  titleEn: string;
  titleGu: string | null;
  imagePath: string | null;
  imageUrl: string | null;
  linkType: Database["public"]["Enums"]["offer_link_type"];
  linkId: string | null;
  startDate: string;
  endDate: string;
  isActive: boolean;
};

export async function getAdminOffers(): Promise<AdminOffer[]> {
  const db = await createSessionClient();
  const { data, error } = await db
    .from("offers")
    .select(
      "id, title_en, title_gu, image_path, link_type, link_id, start_date, end_date, is_active",
    )
    .order("end_date", { ascending: false });
  if (error) throw new Error(`getAdminOffers: ${error.message}`);
  return data.map((o) => ({
    id: o.id,
    titleEn: o.title_en,
    titleGu: o.title_gu,
    imagePath: o.image_path,
    imageUrl: o.image_path ? publicImageUrl("offers", o.image_path) : null,
    linkType: o.link_type,
    linkId: o.link_id,
    startDate: o.start_date,
    endDate: o.end_date,
    isActive: o.is_active,
  }));
}

export type AdminReminder = {
  id: string;
  title: string;
  amount: number;
  dueDate: string;
  note: string | null;
  status: "pending" | "paid";
  paidAt: string | null;
};

/** Owner only (RLS returns nothing for staff). */
export async function getReminders(): Promise<AdminReminder[]> {
  const db = await createSessionClient();
  const { data, error } = await db
    .from("payment_reminders")
    .select("id, title, amount, due_date, note, status, paid_at")
    .order("due_date");
  if (error) throw new Error(`getReminders: ${error.message}`);
  return data.map((r) => ({
    id: r.id,
    title: r.title,
    amount: Number(r.amount),
    dueDate: r.due_date,
    note: r.note,
    status: r.status,
    paidAt: r.paid_at,
  }));
}

export type AdminSettings = {
  shopNameEn: string;
  shopNameGu: string;
  logoPath: string | null;
  logoUrl: string | null;
  addressEn: string;
  addressGu: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  notificationEmail: string;
  workingHours: Record<
    "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun",
    { closed: boolean; open: string; close: string }
  >;
  mapEmbedUrl: string;
  mapLat: string;
  mapLng: string;
  fssaiNumber: string;
  gstin: string;
  aboutEn: string;
  aboutGu: string;
};

export async function getAdminSettings(): Promise<AdminSettings | null> {
  const db = await createSessionClient();
  const { data, error } = await db
    .from("shop_settings")
    .select("*")
    .maybeSingle();
  if (error) throw new Error(`getAdminSettings: ${error.message}`);
  if (!data) return null;
  const hours = parseWorkingHours(data.working_hours);
  const workingHours = Object.fromEntries(
    Object.entries(hours).map(([day, h]) => [
      day,
      h
        ? { closed: false, open: h.open, close: h.close }
        : { closed: true, open: "08:00", close: "21:00" },
    ]),
  ) as AdminSettings["workingHours"];
  return {
    shopNameEn: data.shop_name_en,
    shopNameGu: data.shop_name_gu ?? "",
    logoPath: data.logo_path,
    logoUrl: data.logo_path ? publicImageUrl("offers", data.logo_path) : null,
    addressEn: data.address_en,
    addressGu: data.address_gu ?? "",
    phone: data.phone,
    whatsappNumber: data.whatsapp_number,
    email: data.email ?? "",
    notificationEmail: data.notification_email ?? "",
    workingHours,
    mapEmbedUrl: data.map_embed_url ?? "",
    mapLat: data.map_lat === null ? "" : String(data.map_lat),
    mapLng: data.map_lng === null ? "" : String(data.map_lng),
    fssaiNumber: data.fssai_number ?? "",
    gstin: data.gstin ?? "",
    aboutEn: data.about_en ?? "",
    aboutGu: data.about_gu ?? "",
  };
}
