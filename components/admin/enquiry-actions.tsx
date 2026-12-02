"use client";

import { Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { deleteEnquiry, updateEnquiry } from "@/app/actions/admin-ops";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { ConfirmDialog } from "./confirm-dialog";

type Status = "new" | "contacted" | "closed";

/** Status buttons (New / Contacted / Closed), owner note, delete (owner). */
export function EnquiryActions({
  id,
  refNo,
  status,
  note,
  canDelete,
}: {
  id: string;
  refNo: number;
  status: Status;
  note: string;
  canDelete: boolean;
}) {
  const t = useTranslations("Admin.enquiries");
  const tc = useTranslations("Admin.common");
  const router = useRouter();
  const [current, setCurrent] = useState(status);
  const [draft, setDraft] = useState(note);
  const [saving, setSaving] = useState(false);
  const label: Record<Status, string> = {
    new: t("statusNew"),
    contacted: t("statusContacted"),
    closed: t("statusClosed"),
  };

  async function changeStatus(next: Status) {
    const before = current;
    setCurrent(next);
    const res = await updateEnquiry({ id, status: next }).catch(() => null);
    if (!res?.ok) {
      setCurrent(before);
      toast.error(res ? tc("error") : tc("offline"));
      return;
    }
    toast.success(t("statusSaved", { status: label[next] }));
    router.refresh();
  }

  async function saveNote() {
    setSaving(true);
    const res = await updateEnquiry({ id, ownerNote: draft }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      toast.error(res ? tc("error") : tc("offline"));
      return;
    }
    toast.success(t("noteSaved"));
  }

  return (
    <div className="space-y-4">
      <section className="space-y-2 rounded-2xl bg-card p-4 shadow-card">
        <h2 className="font-bold">{t("setStatus")}</h2>
        <div
          role="radiogroup"
          aria-label={t("status")}
          className="grid grid-cols-3 gap-2"
        >
          {(["new", "contacted", "closed"] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={current === s}
              onClick={() => current !== s && changeStatus(s)}
              className={cn(
                "min-h-12 rounded-xl border font-semibold",
                current === s
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card hover:border-primary",
              )}
            >
              {label[s]}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2 rounded-2xl bg-card p-4 shadow-card">
        <Label htmlFor="owner-note" className="font-bold">
          {t("note")}
        </Label>
        <textarea
          id="owner-note"
          rows={3}
          maxLength={1000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t("notePlaceholder")}
          className="w-full rounded-xl border border-input bg-background px-3 py-2 text-base"
        />
        <Button
          type="button"
          variant="outline"
          disabled={saving || draft === note}
          onClick={saveNote}
        >
          {saving ? tc("saving") : t("saveNote")}
        </Button>
      </section>

      {canDelete && (
        <ConfirmDialog
          title={t("deleteConfirm", { ref: refNo })}
          confirmLabel={tc("delete")}
          onConfirm={async () => {
            const res = await deleteEnquiry(id);
            if (!res.ok) {
              toast.error(tc("error"));
              return;
            }
            toast.success(t("deleted"));
            router.replace("/admin/enquiries");
          }}
          trigger={(open) => (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              onClick={open}
            >
              <Trash2Icon aria-hidden data-icon="inline-start" />
              {tc("delete")}
            </Button>
          )}
        />
      )}
    </div>
  );
}
