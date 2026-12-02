"use client";

import { AlertTriangleIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

/** Admin error screen: something failed while loading or saving. */
export default function AdminError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  const t = useTranslations("Admin.common");
  return (
    <section
      role="alert"
      className="space-y-4 rounded-2xl bg-card p-6 text-center shadow-card"
    >
      <AlertTriangleIcon
        aria-hidden
        className="mx-auto size-10 text-destructive"
      />
      <p className="text-lg font-semibold">
        {typeof navigator !== "undefined" && !navigator.onLine
          ? t("offline")
          : t("error")}
      </p>
      <Button size="lg" onClick={() => reset()}>
        {t("retry")}
      </Button>
    </section>
  );
}
