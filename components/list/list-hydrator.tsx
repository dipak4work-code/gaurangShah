"use client";

import { useEffect } from "react";

import { LIST_STORAGE_KEY, useListStore } from "@/lib/list/store";

/** Loads My List from the device after mount and keeps tabs in sync. */
export function ListHydrator() {
  useEffect(() => {
    void useListStore.persist.rehydrate();
    const onStorage = (e: StorageEvent) => {
      if (e.key === LIST_STORAGE_KEY) void useListStore.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return null;
}
