"use client";

import { WifiOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";

const subscribe = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

export default function PublicError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  const t = useTranslations("Error");
  const tCommon = useTranslations("Common");
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );

  return (
    <section className="mx-auto max-w-xl px-4 py-16 text-center" role="alert">
      <WifiOffIcon
        aria-hidden
        className="mx-auto size-12 text-muted-foreground"
      />
      <h1 className="mt-4 text-2xl font-bold">
        {online ? t("title") : tCommon("offline")}
      </h1>
      <p className="mt-3 text-muted-foreground">{t("body")}</p>
      <Button size="lg" className="mt-8" onClick={() => reset()}>
        {t("retry")}
      </Button>
    </section>
  );
}
