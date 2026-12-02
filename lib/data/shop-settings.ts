import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import type { AppLocale } from "@/i18n/routing";
import { WEEKDAYS, type DayHours, type WorkingHours } from "@/lib/shop/hours";
import { createPublicClient } from "@/lib/supabase/public";

import { TAGS } from "./cache-tags";
import { publicImageUrl } from "./storage";

/** Public shop settings (never includes notification_email). */
export type ShopSettings = {
  shopName: Record<AppLocale, string>;
  address: Record<AppLocale, string>;
  about: Record<AppLocale, string | null>;
  logoUrl: string | null;
  phone: string;
  /** E.164 without "+", e.g. 91XXXXXXXXXX */
  whatsappNumber: string;
  email: string | null;
  workingHours: WorkingHours;
  mapEmbedUrl: string | null;
  mapLat: number | null;
  mapLng: number | null;
  fssaiNumber: string | null;
  gstin: string | null;
};

// anon has column-level SELECT on shop_settings: list columns, never "*".
const COLUMNS =
  "shop_name_en, shop_name_gu, logo_path, address_en, address_gu, phone, whatsapp_number, email, working_hours, map_embed_url, map_lat, map_lng, fssai_number, gstin, about_en, about_gu";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Defensive parse of the jsonb column; anything malformed counts as closed. */
export function parseWorkingHours(raw: unknown): WorkingHours {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  return Object.fromEntries(
    WEEKDAYS.map((day) => {
      const d = obj[day] as
        { open?: unknown; close?: unknown } | null | undefined;
      const valid =
        d &&
        typeof d.open === "string" &&
        typeof d.close === "string" &&
        TIME.test(d.open) &&
        TIME.test(d.close);
      return [
        day,
        valid ? ({ open: d.open, close: d.close } as DayHours) : null,
      ];
    }),
  ) as WorkingHours;
}

const FALLBACK: ShopSettings = {
  shopName: { en: "Kirana Store", gu: "કિરાણા સ્ટોર" },
  address: { en: "", gu: "" },
  about: { en: null, gu: null },
  logoUrl: null,
  phone: "",
  whatsappNumber: "",
  email: null,
  workingHours: parseWorkingHours({}),
  mapEmbedUrl: null,
  mapLat: null,
  mapLng: null,
  fssaiNumber: null,
  gstin: null,
};

export async function getShopSettings(): Promise<ShopSettings> {
  "use cache";
  cacheTag(TAGS.shopSettings);
  cacheLife("days");

  const { data, error } = await createPublicClient()
    .from("shop_settings")
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw new Error(`getShopSettings: ${error.message}`);
  if (!data) return FALLBACK;

  return {
    shopName: {
      en: data.shop_name_en,
      gu: data.shop_name_gu || data.shop_name_en,
    },
    address: { en: data.address_en, gu: data.address_gu || data.address_en },
    about: { en: data.about_en, gu: data.about_gu || data.about_en },
    // Logo lives in the public `offers` bucket under branding/ (uploaded in Milestone 5).
    logoUrl: data.logo_path ? publicImageUrl("offers", data.logo_path) : null,
    phone: data.phone,
    whatsappNumber: data.whatsapp_number,
    email: data.email,
    workingHours: parseWorkingHours(data.working_hours),
    mapEmbedUrl: data.map_embed_url,
    mapLat: data.map_lat === null ? null : Number(data.map_lat),
    mapLng: data.map_lng === null ? null : Number(data.map_lng),
    fssaiNumber: data.fssai_number,
    gstin: data.gstin,
  };
}
