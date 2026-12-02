import { describe, expect, it } from "vitest";

import { buildEnquiryEmail } from "@/lib/email/enquiry-email";

const base = {
  ref: 12,
  customerName: "Ramesh <script>",
  mobile: "9876543210",
  locale: "gu" as const,
  adminUrl: "https://shop.example/en/admin/enquiries/abc",
  shopName: "Kirana Store",
};

describe("buildEnquiryEmail", () => {
  it("summarises a list with items, total and reply links", () => {
    const mail = buildEnquiryEmail({
      ...base,
      type: "list",
      message: null,
      items: [
        { name: "Toor Dal", label: "1 kg", qty: 2, price: 165 },
        { name: "Jaggery", label: "500 g", qty: 1, price: 30 },
      ],
    });
    expect(mail.subject).toBe("New shopping list #12 from Ramesh <script>");
    expect(mail.text).toContain("1) Toor Dal 1 kg x 2 (₹165 each)");
    expect(mail.text).toContain("Approximate total: ₹360");
    expect(mail.text).toContain("https://wa.me/919876543210");
    expect(mail.text).toContain(base.adminUrl);
    expect(mail.text).toContain("Language: Gujarati");
  });

  it("escapes customer input in the HTML version", () => {
    const mail = buildEnquiryEmail({
      ...base,
      type: "single",
      message: "<b>hi</b>",
      items: [],
    });
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("Ramesh &lt;script&gt;");
    expect(mail.html).toContain("&lt;b&gt;hi&lt;/b&gt;");
  });
});
