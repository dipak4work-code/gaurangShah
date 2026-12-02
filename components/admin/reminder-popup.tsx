"use client";

import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { setReminderPaid } from "@/app/actions/admin-ops";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Link, useRouter } from "@/i18n/navigation";
import { daysBetween } from "@/lib/admin/reminders";
import { formatDate, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

type DueReminder = {
  id: string;
  title: string;
  amount: number;
  dueDate: string;
};

const storageKey = (sessionId: string) => `reminder-popup-seen:${sessionId}`;

// Was the popup already shown in this login session? Decided on the first read
// (which also records it), then stable for the life of the page.
const seenCache = new Map<string, boolean>();
function seenBefore(sessionId: string): boolean {
  if (!seenCache.has(sessionId)) {
    let seen = false;
    try {
      seen = localStorage.getItem(storageKey(sessionId)) === "1";
      localStorage.setItem(storageKey(sessionId), "1");
    } catch {
      // Storage blocked: show it (better than never reminding).
    }
    seenCache.set(sessionId, seen);
  }
  return seenCache.get(sessionId)!;
}
const noSubscribe = () => () => {};

/**
 * Shown once per login session (owner only) when reminders are overdue or due
 * within 3 days. Overdue in red, due soon in amber.
 */
export function ReminderPopup({
  reminders,
  sessionId,
  today,
}: {
  reminders: DueReminder[];
  sessionId: string;
  today: string;
}) {
  const t = useTranslations("Admin.popup");
  const tr = useTranslations("Admin.reminders");
  const tc = useTranslations("Admin.common");
  const router = useRouter();
  const [dismissed, setDismissed] = useState(false);
  const [list, setList] = useState(reminders);
  // Server: treat as seen (render nothing); browser: real answer after hydration.
  const alreadySeen = useSyncExternalStore(
    noSubscribe,
    () => seenBefore(sessionId),
    () => true,
  );
  const open = !alreadySeen && !dismissed && list.length > 0;
  const setOpen = (next: boolean) => {
    if (!next) setDismissed(true);
  };

  async function markPaid(id: string) {
    const res = await setReminderPaid(id, true).catch(() => null);
    if (!res?.ok) {
      toast.error(res ? tc("error") : tc("offline"));
      return;
    }
    toast.success(tr("markedPaid"));
    setList((l) => l.filter((r) => r.id !== id));
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        closeLabel={t("later")}
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle className="text-xl">{t("title")}</DialogTitle>
          <DialogDescription>{t("intro")}</DialogDescription>
        </DialogHeader>
        <ul className="space-y-2">
          {list.map((r) => {
            const days = daysBetween(today, r.dueDate);
            const overdue = days < 0;
            return (
              <li
                key={r.id}
                className={cn(
                  "space-y-2 rounded-xl border-2 p-3",
                  overdue
                    ? "border-destructive bg-destructive/5"
                    : "border-saffron bg-saffron/10",
                )}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="font-semibold">{r.title}</span>
                  <span className="text-lg font-bold tabular-nums">
                    {formatPrice(r.amount, "en")}
                  </span>
                </div>
                <p
                  className={cn(
                    "text-sm font-semibold",
                    overdue ? "text-destructive" : "text-foreground",
                  )}
                >
                  {overdue
                    ? tr("overdue", { days: -days })
                    : days === 0
                      ? tr("dueToday")
                      : tr("dueIn", { days })}{" "}
                  · {formatDate(r.dueDate, "en")}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => markPaid(r.id)}
                >
                  <CheckIcon aria-hidden data-icon="inline-start" />
                  {tr("markPaid")}
                </Button>
              </li>
            );
          })}
        </ul>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button asChild variant="link" className="px-0">
            <Link href="/admin/reminders" onClick={() => setOpen(false)}>
              {t("viewAll")}
            </Link>
          </Button>
          <Button onClick={() => setOpen(false)}>{t("later")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
