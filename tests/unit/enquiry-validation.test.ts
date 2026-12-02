import { describe, expect, it } from "vitest";

import {
  enquiryFormSchema,
  fieldErrors,
  listEnquiryPayload,
  normalizeMobile,
} from "@/lib/validation/enquiry";

describe("normalizeMobile", () => {
  it.each([
    ["9876543210", "9876543210"],
    ["+91 98765 43210", "9876543210"],
    ["098765-43210", "9876543210"],
    ["91-9876543210", "9876543210"],
  ])("%s → %s", (raw, expected) => {
    expect(normalizeMobile(raw)).toBe(expected);
  });
});

describe("enquiryFormSchema", () => {
  it("accepts a valid enquiry and normalizes it", () => {
    const r = enquiryFormSchema.parse({
      name: "  Ramesh ",
      mobile: "+91 98765 43210",
      consent: true,
    });
    expect(r).toEqual({
      name: "Ramesh",
      mobile: "9876543210",
      consent: true,
      message: "",
    });
  });

  it("returns translatable error keys", () => {
    const r = enquiryFormSchema.safeParse({
      name: " ",
      mobile: "12345",
      consent: false,
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(fieldErrors(r.error)).toEqual({
        name: "nameRequired",
        mobile: "mobileInvalid",
        consent: "consentRequired",
      });
    }
  });

  it("rejects landline-looking numbers", () => {
    expect(
      enquiryFormSchema.safeParse({
        name: "A",
        mobile: "2612345678",
        consent: true,
      }).success,
    ).toBe(false);
  });
});

describe("listEnquiryPayload", () => {
  const base = {
    name: "Ramesh",
    mobile: "9876543210",
    consent: true,
    locale: "gu",
    turnstileToken: "token",
  };

  it("requires at least one item", () => {
    const r = listEnquiryPayload.safeParse({ ...base, items: [] });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error).items).toBe("listEmpty");
  });

  it("requires a captcha token", () => {
    const r = listEnquiryPayload.safeParse({
      ...base,
      turnstileToken: "",
      items: [{ variantId: crypto.randomUUID(), qty: 1 }],
    });
    expect(r.success).toBe(false);
    if (!r.success)
      expect(fieldErrors(r.error).turnstileToken).toBe("captchaRequired");
  });

  it("caps quantities", () => {
    const r = listEnquiryPayload.safeParse({
      ...base,
      items: [{ variantId: crypto.randomUUID(), qty: 500 }],
    });
    expect(r.success).toBe(false);
  });
});
