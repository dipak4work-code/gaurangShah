import { describe, expect, it } from "vitest";

import { offerSchema, settingsSchema } from "@/lib/validation/admin";

const day = { closed: false, open: "08:00", close: "21:00" };
const base = {
  shopNameEn: "Kirana Store",
  whatsappNumber: "+91 98765 43210",
  workingHours: {
    mon: day,
    tue: day,
    wed: day,
    thu: day,
    fri: day,
    sat: day,
    sun: { ...day, closed: true },
  },
};

describe("settingsSchema", () => {
  it("normalizes the WhatsApp number and empty coordinates", () => {
    const r = settingsSchema.parse({ ...base, mapLat: "", mapLng: " 72.95 " });
    expect(r.whatsappNumber).toBe("919876543210");
    expect(r.mapLat).toBe("");
    expect(r.mapLng).toBe(72.95);
  });

  it("rejects non-Google map links, bad emails and impossible coordinates", () => {
    const r = settingsSchema.safeParse({
      ...base,
      mapEmbedUrl: "https://evil.example/maps/embed?x",
      notificationEmail: "not-an-email",
      mapLat: "123",
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      const paths = r.error.issues.map((i) => i.path.join("."));
      expect(paths).toEqual(
        expect.arrayContaining(["mapEmbedUrl", "notificationEmail", "mapLat"]),
      );
    }
  });

  it("accepts the key-free ?output=embed form and rejects a plain search link", () => {
    const ok = settingsSchema.safeParse({
      ...base,
      mapEmbedUrl:
        "https://www.google.com/maps?q=22.69443665,73.11425891&z=17&output=embed",
    });
    expect(ok.success).toBe(true);
    const search = settingsSchema.safeParse({
      ...base,
      mapEmbedUrl: "https://maps.google.com/maps/search/Shop/@22.69,73.11,17z",
    });
    expect(search.success).toBe(false);
  });

  it("accepts a Google Maps embed link", () => {
    expect(
      settingsSchema.safeParse({
        ...base,
        mapEmbedUrl: "https://www.google.com/maps/embed?pb=!1m18",
      }).success,
    ).toBe(true);
  });

  it("rejects identical open and close times on an open day", () => {
    const r = settingsSchema.safeParse({
      ...base,
      workingHours: {
        ...base.workingHours,
        mon: { closed: false, open: "09:00", close: "09:00" },
      },
    });
    expect(r.success).toBe(false);
  });
});

describe("offerSchema", () => {
  const offer = {
    titleEn: "Diwali",
    linkType: "none",
    startDate: "2026-12-01",
    endDate: "2026-12-10",
    isActive: true,
  } as const;

  it("requires end date on/after start date", () => {
    const r = offerSchema.safeParse({ ...offer, endDate: "2026-11-30" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe("endBeforeStart");
  });

  it("requires a target when linking to a product or category", () => {
    const r = offerSchema.safeParse({ ...offer, linkType: "product" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe("pickTarget");
  });
});
