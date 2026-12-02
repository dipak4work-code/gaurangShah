"use client";

import { DownloadIcon, FileSpreadsheetIcon, UploadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { importReminders } from "@/app/actions/admin-ops";
import type { PreviewRow } from "@/app/api/admin/reminders/import/route";
import { FormAlert } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { formatDate, formatPrice } from "@/lib/format";

/** Excel download / template / bulk-import controls for the reminders page. */
export function ReminderExcel() {
  const t = useTranslations("Admin.reminders");
  const tc = useTranslations("Admin.common");
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<PreviewRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const te = useTranslations("Admin.reminders.import.err");
  const errorText = (key: string) =>
    te.has(key as Parameters<typeof te>[0])
      ? te(key as Parameters<typeof te>[0])
      : te("server");

  const ready = (rows ?? []).filter((r) => r.state === "ok");
  const duplicates = (rows ?? []).filter((r) => r.state === "duplicate").length;
  const problems = (rows ?? []).filter((r) => r.state === "error").length;

  function close() {
    setOpen(false);
    setRows(null);
    setError(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    setRows(null);
    try {
      const body = new FormData();
      body.set("file", file);
      const res = await fetch("/api/admin/reminders/import", {
        method: "POST",
        body,
      });
      const json = (await res.json().catch(() => ({}))) as {
        rows?: PreviewRow[];
        error?: string;
      };
      if (!res.ok || !json.rows) {
        setError(errorText(json.error ?? "server"));
        return;
      }
      setRows(json.rows);
    } catch {
      setError(tc("offline"));
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    const toSave = ready.flatMap((r) =>
      r.state === "ok"
        ? [
            {
              title: r.title,
              amount: r.amount,
              dueDate: r.dueDate,
              note: r.note,
              status: r.status,
            },
          ]
        : [],
    );
    if (toSave.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await importReminders(toSave);
      if (!res.ok) {
        setError(tc("error"));
        return;
      }
      toast.success(
        t("import.imported", {
          inserted: res.data.inserted,
          skipped: res.data.skipped + duplicates + problems,
        }),
      );
      close();
      router.refresh();
    } catch {
      setError(tc("offline"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="lg"
          onClick={() => (open ? close() : setOpen(true))}
          aria-expanded={open}
        >
          <UploadIcon aria-hidden data-icon="inline-start" />
          {t("import.importExcel")}
        </Button>
        <Button variant="outline" size="lg" asChild>
          <a href="/api/admin/reminders/export" download>
            <DownloadIcon aria-hidden data-icon="inline-start" />
            {t("import.exportExcel")}
          </a>
        </Button>
      </div>

      {open && (
        <section
          aria-label={t("import.importTitle")}
          className="space-y-3 rounded-2xl bg-card p-4 shadow-card"
        >
          <h2 className="text-lg font-bold">{t("import.importTitle")}</h2>
          <p className="text-muted-foreground">{t("import.importHelp")}</p>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="lg" asChild>
              <a href="/api/admin/reminders/template" download>
                <FileSpreadsheetIcon aria-hidden data-icon="inline-start" />
                {t("import.downloadTemplate")}
              </a>
            </Button>
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 font-medium text-primary-foreground focus-within:ring-3 focus-within:ring-ring/50">
              <UploadIcon aria-hidden className="size-4" />
              {t("import.chooseFile")}
              <input
                ref={fileInput}
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                data-testid="reminder-file"
                onChange={onFile}
                disabled={busy}
              />
            </label>
          </div>

          {busy && !rows && <p role="status">{t("import.checking")}</p>}
          <FormAlert message={error} />

          {rows && (
            <div className="space-y-3">
              <p className="font-semibold" role="status">
                {t("import.summary", {
                  ready: ready.length,
                  duplicates,
                  errors: problems,
                })}
              </p>
              <div className="max-h-80 overflow-auto rounded-xl border">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-secondary">
                    <tr>
                      <th className="p-2">{t("import.colRow")}</th>
                      <th className="p-2">{t("import.colTitle")}</th>
                      <th className="p-2 text-right">
                        {t("import.colAmount")}
                      </th>
                      <th className="p-2">{t("import.colDue")}</th>
                      <th className="p-2">{t("import.colResult")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.row} className="border-t align-top">
                        <td className="p-2 tabular-nums">{r.row}</td>
                        <td className="p-2">{r.title}</td>
                        <td className="p-2 text-right tabular-nums">
                          {r.state === "error"
                            ? "–"
                            : formatPrice(r.amount, "en")}
                        </td>
                        <td className="p-2">
                          {r.state === "error"
                            ? "–"
                            : formatDate(r.dueDate, "en")}
                        </td>
                        <td
                          className={
                            r.state === "error"
                              ? "p-2 font-medium text-destructive"
                              : r.state === "duplicate"
                                ? "p-2 text-muted-foreground"
                                : "p-2 font-medium text-brand"
                          }
                        >
                          {r.state === "error"
                            ? errorText(r.error)
                            : r.state === "duplicate"
                              ? t("import.stateDuplicate")
                              : t("import.stateOk")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="lg"
                  onClick={confirm}
                  disabled={busy || ready.length === 0}
                >
                  {busy
                    ? tc("saving")
                    : ready.length === 0
                      ? t("import.noneReady")
                      : t("import.importNow", { count: ready.length })}
                </Button>
                <Button size="lg" variant="outline" onClick={close}>
                  {tc("cancel")}
                </Button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
