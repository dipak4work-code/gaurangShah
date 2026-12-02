"use server";

import { z } from "zod";

import { MAX_IMPORT_ROWS, reminderKey } from "@/lib/admin/reminder-sheet";
import { assertAdmin } from "@/lib/auth/admin";
import { TAGS } from "@/lib/data/cache-tags";
import {
  type ActionResult,
  dbError,
  fail,
  issuesToFields,
  refreshPublicSite,
} from "@/lib/server/public-refresh";
import { createSessionClient } from "@/lib/supabase/server";
import {
  enquiryUpdateSchema,
  offerSchema,
  type OfferInput,
  reminderSchema,
  type ReminderInput,
  settingsSchema,
  type SettingsInput,
} from "@/lib/validation/admin";
import { normalizeMobile } from "@/lib/validation/enquiry";

/**
 * Admin operations (Milestone 5). Same pattern as admin-catalog.ts: check the
 * session/role, write with the admin's own session (RLS re-checks), refresh
 * public pages where the change is visible to customers.
 */

async function guard(owner = false): Promise<string | null> {
  try {
    await assertAdmin(owner);
    return null;
  } catch {
    return owner ? "ownerOnly" : "error";
  }
}

const uuid = z.uuid();

// ---------------------------------------------------------------------------
// Enquiries
// ---------------------------------------------------------------------------

export async function updateEnquiry(input: {
  id: string;
  status?: "new" | "contacted" | "closed";
  ownerNote?: string;
}): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return fail(denied);
  const parsed = enquiryUpdateSchema.safeParse(input);
  if (!parsed.success) return fail("error");
  const { id, status, ownerNote } = parsed.data;

  const patch: { status?: typeof status; owner_note?: string | null } = {};
  if (status) patch.status = status;
  if (ownerNote !== undefined) patch.owner_note = ownerNote || null;

  const db = await createSessionClient();
  const { data, error } = await db
    .from("enquiries")
    .update(patch)
    .eq("id", id)
    .select("id");
  if (error) return fail(dbError(error, "updateEnquiry"));
  if (!data.length) return fail("error");
  return { ok: true };
}

/** Owner only. */
export async function deleteEnquiry(id: string): Promise<ActionResult> {
  const denied = await guard(true);
  if (denied) return fail(denied);
  if (!uuid.safeParse(id).success) return fail("error");
  const db = await createSessionClient();
  const { error } = await db.from("enquiries").delete().eq("id", id);
  if (error) return fail(dbError(error, "deleteEnquiry"));
  return { ok: true };
}

const mobileSchema = z
  .string()
  .transform(normalizeMobile)
  .pipe(z.string().regex(/^[6-9]\d{9}$/));

/** Owner only: how many enquiries are stored for a mobile number. */
export async function countCustomerData(
  mobile: string,
): Promise<ActionResult<{ mobile: string; count: number }>> {
  const denied = await guard(true);
  if (denied) return fail(denied);
  const parsed = mobileSchema.safeParse(mobile);
  if (!parsed.success) return fail("mobileInvalid");
  const db = await createSessionClient();
  const { count, error } = await db
    .from("enquiries")
    .select("id", { count: "exact", head: true })
    .eq("mobile", parsed.data);
  if (error) return fail(dbError(error, "countCustomerData"));
  return { ok: true, data: { mobile: parsed.data, count: count ?? 0 } };
}

/** Owner only (DPDP request): delete every enquiry and list for a mobile number. */
export async function deleteCustomerData(
  mobile: string,
): Promise<ActionResult<{ count: number }>> {
  const denied = await guard(true);
  if (denied) return fail(denied);
  const parsed = mobileSchema.safeParse(mobile);
  if (!parsed.success) return fail("mobileInvalid");
  const db = await createSessionClient();
  const { data, error } = await db
    .from("enquiries")
    .delete()
    .eq("mobile", parsed.data)
    .select("id");
  if (error) return fail(dbError(error, "deleteCustomerData"));
  console.info(`[admin] customer data deleted: ${data.length} enquiries`);
  return { ok: true, data: { count: data.length } };
}

// ---------------------------------------------------------------------------
// Offers
// ---------------------------------------------------------------------------

const OFFER_PATHS = ["/", "/offers"];

export async function saveOffer(
  input: OfferInput,
): Promise<ActionResult<{ id: string }>> {
  const denied = await guard();
  if (denied) return fail(denied);
  const parsed = offerSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", issuesToFields(parsed.error));
  const o = parsed.data;
  const row = {
    title_en: o.titleEn,
    title_gu: o.titleGu || null,
    image_path: o.imagePath,
    link_type: o.linkType,
    link_id: o.linkType === "none" ? null : o.linkId,
    start_date: o.startDate,
    end_date: o.endDate,
    is_active: o.isActive,
  };

  const db = await createSessionClient();
  let id = o.id;
  let oldImage: string | null = null;
  if (id) {
    const { data: before } = await db
      .from("offers")
      .select("image_path")
      .eq("id", id)
      .maybeSingle();
    oldImage = before?.image_path ?? null;
    const { error } = await db.from("offers").update(row).eq("id", id);
    if (error) return fail(dbError(error, "saveOffer"));
  } else {
    const { data, error } = await db
      .from("offers")
      .insert(row)
      .select("id")
      .single();
    if (error) return fail(dbError(error, "saveOffer"));
    id = data.id;
  }
  if (oldImage && oldImage !== o.imagePath) {
    await db.storage.from("offers").remove([oldImage]);
  }
  await refreshPublicSite([TAGS.offers], OFFER_PATHS);
  return { ok: true, data: { id } };
}

export async function deleteOffer(id: string): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return fail(denied);
  if (!uuid.safeParse(id).success) return fail("error");
  const db = await createSessionClient();
  const { data, error } = await db
    .from("offers")
    .delete()
    .eq("id", id)
    .select("image_path")
    .single();
  if (error) return fail(dbError(error, "deleteOffer"));
  if (data.image_path)
    await db.storage.from("offers").remove([data.image_path]);
  await refreshPublicSite([TAGS.offers], OFFER_PATHS);
  return { ok: true };
}

export async function setOfferActive(
  id: string,
  isActive: boolean,
): Promise<ActionResult> {
  const denied = await guard();
  if (denied) return fail(denied);
  if (!uuid.safeParse(id).success) return fail("error");
  const db = await createSessionClient();
  const { error } = await db
    .from("offers")
    .update({ is_active: isActive })
    .eq("id", id);
  if (error) return fail(dbError(error, "setOfferActive"));
  await refreshPublicSite([TAGS.offers], OFFER_PATHS);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Payment reminders (owner only; never shown publicly)
// ---------------------------------------------------------------------------

export async function saveReminder(
  input: ReminderInput,
): Promise<ActionResult<{ id: string }>> {
  const denied = await guard(true);
  if (denied) return fail(denied);
  const parsed = reminderSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", issuesToFields(parsed.error));
  const r = parsed.data;
  const row = {
    title: r.title,
    amount: r.amount,
    due_date: r.dueDate,
    note: r.note || null,
  };
  const db = await createSessionClient();
  if (r.id) {
    const { error } = await db
      .from("payment_reminders")
      .update(row)
      .eq("id", r.id);
    if (error) return fail(dbError(error, "saveReminder"));
    return { ok: true, data: { id: r.id } };
  }
  const { data, error } = await db
    .from("payment_reminders")
    .insert(row)
    .select("id")
    .single();
  if (error) return fail(dbError(error, "saveReminder"));
  return { ok: true, data: { id: data.id } };
}

const importRowSchema = z.object({
  title: z.string().trim().min(1).max(120),
  amount: z.number().min(0).max(100_000_000),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().trim().max(500),
  status: z.enum(["pending", "paid"]),
});

/**
 * Step 2 of an Excel import (owner only): save the rows the owner confirmed in
 * the preview. Everything is re-validated here and duplicates of existing
 * reminders are skipped again, so the browser is never trusted.
 */
export async function importReminders(
  rows: z.input<typeof importRowSchema>[],
): Promise<ActionResult<{ inserted: number; skipped: number }>> {
  const denied = await guard(true);
  if (denied) return fail(denied);
  const parsed = z
    .array(importRowSchema)
    .min(1)
    .max(MAX_IMPORT_ROWS)
    .safeParse(rows);
  if (!parsed.success) return fail("invalid");

  const db = await createSessionClient();
  const { data: existing, error: readError } = await db
    .from("payment_reminders")
    .select("title, due_date, amount");
  if (readError) return fail(dbError(readError, "importReminders"));

  const seen = new Set(
    existing.map((r) =>
      reminderKey({
        title: r.title,
        dueDate: r.due_date,
        amount: Number(r.amount),
      }),
    ),
  );
  const now = new Date().toISOString();
  const fresh = parsed.data.filter((r) => {
    const key = reminderKey(r);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (fresh.length > 0) {
    const { error } = await db.from("payment_reminders").insert(
      fresh.map((r) => ({
        title: r.title,
        amount: r.amount,
        due_date: r.dueDate,
        note: r.note || null,
        status: r.status,
        paid_at: r.status === "paid" ? now : null,
      })),
    );
    if (error) return fail(dbError(error, "importReminders"));
  }
  return {
    ok: true,
    data: {
      inserted: fresh.length,
      skipped: parsed.data.length - fresh.length,
    },
  };
}

export async function setReminderPaid(
  id: string,
  paid: boolean,
): Promise<ActionResult> {
  const denied = await guard(true);
  if (denied) return fail(denied);
  if (!uuid.safeParse(id).success) return fail("error");
  const db = await createSessionClient();
  const { error } = await db
    .from("payment_reminders")
    .update(
      paid
        ? { status: "paid", paid_at: new Date().toISOString() }
        : { status: "pending", paid_at: null },
    )
    .eq("id", id);
  if (error) return fail(dbError(error, "setReminderPaid"));
  return { ok: true };
}

export async function deleteReminder(id: string): Promise<ActionResult> {
  const denied = await guard(true);
  if (denied) return fail(denied);
  if (!uuid.safeParse(id).success) return fail("error");
  const db = await createSessionClient();
  const { error } = await db.from("payment_reminders").delete().eq("id", id);
  if (error) return fail(dbError(error, "deleteReminder"));
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Shop settings (owner only)
// ---------------------------------------------------------------------------

export async function saveSettings(
  input: SettingsInput,
): Promise<ActionResult> {
  const denied = await guard(true);
  if (denied) return fail(denied);
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", issuesToFields(parsed.error));
  const s = parsed.data;

  const db = await createSessionClient();
  const { data: before } = await db
    .from("shop_settings")
    .select("logo_path")
    .maybeSingle();
  const { data, error } = await db
    .from("shop_settings")
    .update({
      shop_name_en: s.shopNameEn,
      shop_name_gu: s.shopNameGu || null,
      logo_path: s.logoPath,
      address_en: s.addressEn,
      address_gu: s.addressGu || null,
      phone: s.phone,
      whatsapp_number: s.whatsappNumber,
      email: s.email || null,
      notification_email: s.notificationEmail || null,
      working_hours: Object.fromEntries(
        Object.entries(s.workingHours).map(([day, h]) => [
          day,
          h.closed ? null : { open: h.open, close: h.close },
        ]),
      ),
      map_embed_url: s.mapEmbedUrl || null,
      map_lat: s.mapLat === "" ? null : s.mapLat,
      map_lng: s.mapLng === "" ? null : s.mapLng,
      fssai_number: s.fssaiNumber || null,
      gstin: s.gstin || null,
      about_en: s.aboutEn || null,
      about_gu: s.aboutGu || null,
    })
    .eq("singleton", true)
    .select("id");
  if (error) return fail(dbError(error, "saveSettings"));
  if (!data.length) return fail("ownerOnly");

  if (before?.logo_path && before.logo_path !== s.logoPath) {
    await db.storage.from("offers").remove([before.logo_path]);
  }
  // Name, contact, hours, FSSAI/GSTIN appear on every page.
  await refreshPublicSite(
    [TAGS.shopSettings],
    ["/", "/about", "/contact", "/privacy"],
  );
  return { ok: true };
}
