import { describe, expect, it } from "vitest";

import {
  buildListMessage,
  buildProductEnquiryMessage,
  buildWaLink,
  MAX_MESSAGE_LENGTH,
  normalizeWaNumber,
} from "@/lib/whatsapp";

describe("normalizeWaNumber", () => {
  it("keeps digits only", () => {
    expect(normalizeWaNumber("+91 98765-43210")).toBe("919876543210");
  });
});

describe("buildWaLink", () => {
  it("builds a bare chat link without a message", () => {
    expect(buildWaLink("919876543210")).toBe("https://wa.me/919876543210");
  });

  it("URL-encodes the message, including Gujarati text", () => {
    const link = buildWaLink("919876543210", "Hi, તુવેર દાળ (1 kg) & more?");
    const url = new URL(link);
    expect(url.origin + url.pathname).toBe("https://wa.me/919876543210");
    expect(url.searchParams.get("text")).toBe("Hi, તુવેર દાળ (1 kg) & more?");
    expect(link).not.toContain(" ");
  });
});

describe("buildProductEnquiryMessage", () => {
  it("matches the spec example in English", () => {
    expect(
      buildProductEnquiryMessage({ name: "Toor Dal" }, { label: "1 kg" }, "en"),
    ).toBe("Hi, I am interested in Toor Dal (1 kg).");
  });

  it("is in Gujarati for the gu locale", () => {
    expect(
      buildProductEnquiryMessage({ name: "તુવેર દાળ" }, { label: "1 kg" }, "gu"),
    ).toBe("નમસ્તે, મને તુવેર દાળ (1 kg) માં રસ છે.");
  });

  it("adds quantity, message and enquiry number on extra lines", () => {
    expect(
      buildProductEnquiryMessage(
        { name: "Toor Dal" },
        { label: "5 kg" },
        "en",
        {
          qty: 2,
          message: "  Is it fresh stock? ",
          ref: 42,
        },
      ),
    ).toBe(
      "Hi, I am interested in Toor Dal (5 kg) x 2.\nIs it fresh stock?\nEnquiry #42",
    );
  });

  it("falls back to a general greeting without a product", () => {
    expect(buildProductEnquiryMessage(null, null, "en")).toBe(
      "Hi, I have a question.",
    );
  });
});

describe("buildListMessage", () => {
  const customer = { name: "Ramesh", mobile: "9876543210" };

  it("numbers items and appends name and mobile", () => {
    const msg = buildListMessage(
      [
        { name: "Toor Dal", label: "1 kg", qty: 2 },
        { name: "Sunflower Oil", label: "1 L", qty: 1 },
      ],
      customer,
      "en",
    );
    expect(msg).toBe(
      [
        "Hi, I would like these items:",
        "1) Toor Dal 1 kg x 2",
        "2) Sunflower Oil 1 L x 1",
        "Name: Ramesh",
        "Mobile: 9876543210",
      ].join("\n"),
    );
  });

  it("uses Gujarati labels for gu and includes the enquiry number", () => {
    const msg = buildListMessage(
      [{ name: "તુવેર દાળ", label: "1 kg", qty: 2 }],
      customer,
      "gu",
      7,
    );
    expect(msg).toBe(
      [
        "નમસ્તે, મારે આ વસ્તુઓ જોઈએ છે:",
        "1) તુવેર દાળ 1 kg x 2",
        "નામ: Ramesh",
        "મોબાઇલ: 9876543210",
        "પૂછપરછ #7",
      ].join("\n"),
    );
  });

  it("truncates long lists with '+N more items (see enquiry #ID)'", () => {
    const items = Array.from({ length: 80 }, (_, i) => ({
      name: `Cold Pressed Groundnut Oil variety ${i + 1}`,
      label: "15 kg tin",
      qty: 3,
    }));
    const msg = buildListMessage(items, customer, "en", 123);
    expect(msg.length).toBeLessThanOrEqual(MAX_MESSAGE_LENGTH);
    expect(msg).toMatch(/\+\d+ more items \(see enquiry #123\)/);
    expect(msg).toContain("1) Cold Pressed Groundnut Oil variety 1");
    expect(msg.endsWith("Mobile: 9876543210\nEnquiry #123")).toBe(true);

    const shown = (msg.match(/^\d+\) /gm) ?? []).length;
    const hidden = Number(msg.match(/\+(\d+) more/)![1]);
    expect(shown + hidden).toBe(80);
  });
});
