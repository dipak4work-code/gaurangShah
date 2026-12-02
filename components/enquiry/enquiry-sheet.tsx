"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useEnquiryUi } from "@/lib/enquiry/store";

import { EnquiryForm } from "./enquiry-form";

const DESKTOP = "(min-width: 768px)";
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(DESKTOP);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

/** Single site-wide enquiry form: bottom sheet on mobile, dialog on desktop. */
export function EnquirySheetHost() {
  const t = useTranslations("Enquiry");
  const tCommon = useTranslations("Common");
  const { open, target, session, close } = useEnquiryUi();
  const desktop = useIsDesktop();

  const title = t("title");
  const description = target
    ? t("about", {
        item: target.label ? `${target.name} (${target.label})` : target.name,
      })
    : undefined;
  const body = <EnquiryForm key={session} target={target} />;
  const onOpenChange = (next: boolean) => {
    if (!next) close();
  };

  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          closeLabel={tCommon("close")}
          className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
        >
          <DialogHeader>
            <DialogTitle className="text-xl">{title}</DialogTitle>
            {description && (
              <DialogDescription className="text-base">
                {description}
              </DialogDescription>
            )}
          </DialogHeader>
          {body}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        // Focus the sheet, not the first input, so the phone keyboard doesn't
        // cover the form before the customer has read it.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        closeLabel={tCommon("close")}
        className="max-h-[92dvh] overflow-y-auto rounded-t-2xl px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="px-0">
          <SheetTitle className="text-xl">{title}</SheetTitle>
          {description && (
            <SheetDescription className="text-base">
              {description}
            </SheetDescription>
          )}
        </SheetHeader>
        {body}
      </SheetContent>
    </Sheet>
  );
}
