"use client";

import { create } from "zustand";

/** What the enquiry sheet is about. */
export type EnquiryTarget = {
  productId: string;
  variantId: string | null;
  name: string;
  label: string | null;
  qty: number;
};

type EnquiryUiState = {
  open: boolean;
  target: EnquiryTarget | null;
  /** Bumped on each open so the form remounts fresh. */
  session: number;
  openFor: (target: EnquiryTarget) => void;
  close: () => void;
};

/** One shared enquiry sheet for the whole site (opened from cards and product pages). */
export const useEnquiryUi = create<EnquiryUiState>()((set) => ({
  open: false,
  target: null,
  session: 0,
  openFor: (target) =>
    set((s) => ({ open: true, target, session: s.session + 1 })),
  close: () => set({ open: false }),
}));
