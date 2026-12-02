"use client";

import { useTranslations } from "next-intl";

import { EnquiryForm } from "./enquiry-form";

/** General enquiry form for the Contact page (no product attached). */
export function ContactForm() {
  const t = useTranslations("Enquiry");
  return (
    <section
      aria-labelledby="contact-form-heading"
      className="space-y-3 rounded-2xl bg-card p-4 shadow-card"
    >
      <h2 id="contact-form-heading" className="text-xl font-bold">
        {t("contactHeading")}
      </h2>
      <EnquiryForm target={null} />
    </section>
  );
}
