"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware";

/** One line in My List, keyed by variant id. Snapshot data is refreshed on /list. */
export type ListItem = {
  variantId: string;
  productId: string;
  slug: string;
  nameEn: string;
  nameGu: string | null;
  label: string;
  price: number;
  qty: number;
  addedAt: number;
};

export const MAX_QTY = 99;
const clampQty = (n: number) =>
  Math.max(1, Math.min(MAX_QTY, Math.round(n) || 1));

type ListState = {
  items: Record<string, ListItem>;
  /** Add a size, or increase its quantity if it is already in the list. */
  add: (item: Omit<ListItem, "qty" | "addedAt">, qty: number) => void;
  setQty: (variantId: string, qty: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  /** Replace snapshot fields (name/label/price) with fresh catalog data. */
  refresh: (
    variantId: string,
    data: Partial<Omit<ListItem, "variantId" | "qty" | "addedAt">>,
  ) => void;
};

// localStorage can throw (private mode, blocked storage, quota): fall back to memory.
const memory = new Map<string, string>();
const safeStorage: StateStorage = {
  getItem: (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memory.get(key) ?? null;
    }
  },
  setItem: (key, value) => {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      memory.set(key, value);
    }
  },
  removeItem: (key) => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      memory.delete(key);
    }
  },
};

export const LIST_STORAGE_KEY = "kirana-my-list";

export const useListStore = create<ListState>()(
  persist(
    (set) => ({
      items: {},
      add: (item, qty) =>
        set((s) => {
          const existing = s.items[item.variantId];
          return {
            items: {
              ...s.items,
              [item.variantId]: {
                ...item,
                qty: clampQty((existing?.qty ?? 0) + qty),
                addedAt: existing?.addedAt ?? Date.now(),
              },
            },
          };
        }),
      setQty: (variantId, qty) =>
        set((s) =>
          s.items[variantId]
            ? {
                items: {
                  ...s.items,
                  [variantId]: { ...s.items[variantId], qty: clampQty(qty) },
                },
              }
            : s,
        ),
      remove: (variantId) =>
        set((s) => {
          const items = { ...s.items };
          delete items[variantId];
          return { items };
        }),
      clear: () => set({ items: {} }),
      refresh: (variantId, data) =>
        set((s) =>
          s.items[variantId]
            ? {
                items: {
                  ...s.items,
                  [variantId]: { ...s.items[variantId], ...data },
                },
              }
            : s,
        ),
    }),
    {
      name: LIST_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ items: s.items }),
      // Rehydrated by <ListHydrator /> after mount, so server and first client
      // render match (empty list) and there is no hydration mismatch.
      skipHydration: true,
    },
  ),
);

/** True once the list has been loaded from the device. */
export function useListHydrated(): boolean {
  return useSyncExternalStore(
    (cb) => useListStore.persist.onFinishHydration(cb),
    () => useListStore.persist.hasHydrated(),
    () => false,
  );
}

/** Number of distinct lines in the list (0 until hydrated). */
export function useListCount(): number {
  const hydrated = useListHydrated();
  const count = useListStore((s) => Object.keys(s.items).length);
  return hydrated ? count : 0;
}
