import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import type { Database } from "@/lib/supabase/database.types";
import { createPublicClient } from "@/lib/supabase/public";

import { TAGS } from "./cache-tags";
import { publicImageUrl } from "./storage";

export type Offer = {
  id: string;
  titleEn: string;
  titleGu: string | null;
  imageUrl: string | null;
  linkType: Database["public"]["Enums"]["offer_link_type"];
  linkId: string | null;
  startDate: string; // YYYY-MM-DD (shop-local)
  endDate: string;
};

/**
 * Offers live today. RLS filters by is_active and the Asia/Kolkata date, so the
 * cache only needs a short life to pick up start/end dates promptly
 * (admin edits also revalidate the tag immediately).
 */
export async function getCurrentOffers(): Promise<Offer[]> {
  "use cache";
  cacheTag(TAGS.offers);
  cacheLife("minutes");

  const { data, error } = await createPublicClient()
    .from("offers")
    .select(
      "id, title_en, title_gu, image_path, link_type, link_id, start_date, end_date",
    )
    .order("sort_order")
    .order("end_date");
  if (error) throw new Error(`getCurrentOffers: ${error.message}`);

  return data.map((o) => ({
    id: o.id,
    titleEn: o.title_en,
    titleGu: o.title_gu,
    imageUrl: o.image_path ? publicImageUrl("offers", o.image_path) : null,
    linkType: o.link_type,
    linkId: o.link_id,
    startDate: o.start_date,
    endDate: o.end_date,
  }));
}
