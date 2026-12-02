"use client";

import {
  CheckIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import {
  deleteReminder,
  saveReminder,
  setReminderPaid,
} from "@/app/actions/admin-ops";
import { FormAlert } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { daysBetween, reminderUrgency } from "@/lib/admin/reminders";
import type { AdminReminder } from "@/lib/data/admin-ops";
import { formatDate, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

import { ConfirmDialog } from "./confirm-dialog";
import { ReminderExcel } from "./reminder-import";

type Draft = {
  id?: string;
  title: string;
  amount: string;
  dueDate: string;
  note: string;
};
type Filter = "pending" | "paid" | "all";

const URGENCY_STYLE = {
  overdue: "border-l-4 border-destructive",
  today: "border-l-4 border-saffron",
  soon: "border-l-4 border-saffron",
  later: "",
  paid: "opacity-70",
};

export function ReminderManager({
  reminders,
  today,
}: {
  reminders: AdminReminder[];
  today: string;
}) {
  const t = useTranslations("Admin.reminders");
  const tc = useTranslations("Admin.common");
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("pending");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const shown = reminders.filter(
    (r) => filter === "all" || r.status === filter,
  );
  const pendingTotal = reminders
    .filter((r) => r.status === "pending")
    .reduce((s, r) => s + r.amount, 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const res = await saveReminder({
        id: draft.id,
        title: draft.title,
        // Empty → NaN so validation rejects it instead of saving ₹0.
        amount:
          draft.amount.trim() === ""
            ? Number.NaN
            : Number(draft.amount.replace(",", ".")),
        dueDate: draft.dueDate,
        note: draft.note,
      });
      if (!res.ok) {
        const f = res.fieldErrors ?? {};
        setError(
          f.title
            ? `${t("name")}: ${tc("required")}`
            : f.amount
              ? `${t("amount")}: ${tc("required")}`
              : f.dueDate
                ? `${t("dueDate")}: ${tc("required")}`
                : tc("error"),
        );
        return;
      }
      toast.success(t("saved"));
      setDraft(null);
      router.refresh();
    } catch {
      setError(tc("offline"));
    } finally {
      setBusy(false);
    }
  }

  async function togglePaid(r: AdminReminder) {
    const res = await setReminderPaid(r.id, r.status !== "paid").catch(
      () => null,
    );
    if (!res?.ok) {
      toast.error(res ? tc("error") : tc("offline"));
      return;
    }
    if (r.status !== "paid") toast.success(t("markedPaid"));
    router.refresh();
  }

  const statusText = (r: AdminReminder) => {
    if (r.status === "paid")
      return r.paidAt
        ? t("paidOn", { date: formatDate(r.paidAt, "en") })
        : t("paid");
    const days = daysBetween(today, r.dueDate);
    if (days < 0) return t("overdue", { days: -days });
    if (days === 0) return t("dueToday");
    return t("dueIn", { days });
  };

  return (
    <div className="space-y-4">
      {draft ? (
        <form
          onSubmit={submit}
          className="grid gap-3 rounded-2xl bg-card p-4 shadow-card sm:grid-cols-2"
        >
          <h2 className="text-lg font-bold sm:col-span-2">
            {draft.id ? t("edit") : t("add")}
          </h2>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="r-title" className="font-semibold">
              {t("name")}
            </Label>
            <Input
              id="r-title"
              placeholder={t("namePlaceholder")}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="r-amount" className="font-semibold">
              {t("amount")}
            </Label>
            <Input
              id="r-amount"
              inputMode="decimal"
              value={draft.amount}
              onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="r-due" className="font-semibold">
              {t("dueDate")}
            </Label>
            <input
              id="r-due"
              type="date"
              className="h-11 w-full rounded-xl border border-input bg-card px-3 text-base"
              value={draft.dueDate}
              onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="r-note" className="font-semibold">
              {t("note")}
            </Label>
            <Input
              id="r-note"
              value={draft.note}
              onChange={(e) => setDraft({ ...draft, note: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <FormAlert message={error} />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" size="lg" disabled={busy}>
              {busy ? tc("saving") : tc("save")}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={() => setDraft(null)}
            >
              {tc("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <Button
          size="lg"
          onClick={() => {
            setError(null);
            setDraft({ title: "", amount: "", dueDate: today, note: "" });
          }}
        >
          <PlusIcon aria-hidden data-icon="inline-start" />
          {t("add")}
        </Button>
      )}

      <ReminderExcel />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="radiogroup"
          aria-label={t("title")}
          className="flex gap-1 rounded-xl border bg-card p-1"
        >
          {(["pending", "paid", "all"] as const).map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                "min-h-10 rounded-lg px-3 font-medium",
                filter === f
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-secondary",
              )}
            >
              {t(f)}
            </button>
          ))}
        </div>
        <p className="font-semibold">
          {t("totalPending", { amount: formatPrice(pendingTotal, "en") })}
        </p>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center shadow-card">
          {t("empty")}
        </p>
      ) : (
        <ul className="space-y-2">
          {shown.map((r) => {
            const urgency = reminderUrgency(r, today);
            return (
              <li
                key={r.id}
                className={cn(
                  // Phones: title + amount on one row, buttons on the next.
                  "grid grid-cols-[1fr_auto] items-center gap-3 rounded-2xl bg-card p-3 shadow-card sm:flex",
                  URGENCY_STYLE[urgency],
                )}
              >
                <span className="min-w-0 sm:flex-1">
                  <span className="block font-semibold">{r.title}</span>
                  <span
                    className={cn(
                      "block text-sm font-medium",
                      urgency === "overdue"
                        ? "text-destructive"
                        : "text-muted-foreground",
                    )}
                  >
                    {statusText(r)} · {formatDate(r.dueDate, "en")}
                  </span>
                  {r.note && (
                    <span className="block text-sm text-muted-foreground">
                      {r.note}
                    </span>
                  )}
                </span>
                <span className="text-lg font-bold tabular-nums">
                  {formatPrice(r.amount, "en")}
                </span>
                <div className="col-span-2 flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => togglePaid(r)}
                  >
                    {r.status === "paid" ? (
                      <RotateCcwIcon aria-hidden data-icon="inline-start" />
                    ) : (
                      <CheckIcon aria-hidden data-icon="inline-start" />
                    )}
                    {r.status === "paid" ? t("markUnpaid") : t("markPaid")}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`${tc("edit")}: ${r.title}`}
                    onClick={() =>
                      setDraft({
                        id: r.id,
                        title: r.title,
                        amount: String(r.amount),
                        dueDate: r.dueDate,
                        note: r.note ?? "",
                      })
                    }
                  >
                    <PencilIcon aria-hidden />
                  </Button>
                  <ConfirmDialog
                    title={t("deleteConfirm", { title: r.title })}
                    confirmLabel={tc("delete")}
                    onConfirm={async () => {
                      const res = await deleteReminder(r.id);
                      if (!res.ok) {
                        toast.error(tc("error"));
                        return;
                      }
                      toast.success(t("deleted"));
                      router.refresh();
                    }}
                    trigger={(open) => (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        aria-label={`${tc("delete")}: ${r.title}`}
                        onClick={open}
                      >
                        <Trash2Icon aria-hidden />
                      </Button>
                    )}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
