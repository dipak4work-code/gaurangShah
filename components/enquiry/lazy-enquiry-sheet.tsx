"use client";

import dynamic from "next/dynamic";

import { useEnquiryUi } from "@/lib/enquiry/store";

// The enquiry form (dialog/sheet, react-hook-form, zod, Turnstile) is only
// downloaded the first time a visitor taps "Enquire".
const EnquirySheetHost = dynamic(
  () => import("./enquiry-sheet").then((m) => m.EnquirySheetHost),
  { ssr: false },
);

export function LazyEnquirySheet() {
  const everOpened = useEnquiryUi((s) => s.session > 0);
  return everOpened ? <EnquirySheetHost /> : null;
}
