/**
 * Excel (.xlsx) import/export for payment reminders. Server-side only
 * (exceljs). Parsing and validation are separate pure steps so they can be
 * unit-tested without a browser:
 *
 *   parseReminderWorkbook(buffer) → rows (cell text/dates/numbers, not yet validated)
 *   validateRow(raw)              → { ok, value } | { ok: false, error }
 */
import ExcelJS from "exceljs";

export const MAX_IMPORT_ROWS = 500;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export type ImportErrorKey =
  "missingTitle" | "badAmount" | "badDate" | "badStatus" | "titleTooLong";

export type ImportRow = {
  title: string;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  note: string;
  status: "pending" | "paid";
};

/** One spreadsheet row as read from the file (values are raw cell contents). */
export type RawRow = {
  row: number; // 1-based sheet row number (for messages)
  title: unknown;
  amount: unknown;
  dueDate: unknown;
  note: unknown;
  status: unknown;
};

export type RowCheck =
  | { row: number; ok: true; value: ImportRow }
  | { row: number; ok: false; error: ImportErrorKey; title: string };

// ---------------------------------------------------------------------------
// Cell helpers
// ---------------------------------------------------------------------------

/** Plain value of an ExcelJS cell (formula results, rich text, hyperlinks → text). */
function cellValue(v: ExcelJS.CellValue): unknown {
  if (v === null || v === undefined) return null;
  if (
    v instanceof Date ||
    typeof v === "number" ||
    typeof v === "string" ||
    typeof v === "boolean"
  )
    return v;
  if (typeof v === "object") {
    if ("result" in v && v.result !== undefined)
      return cellValue(v.result as ExcelJS.CellValue); // formula: use its value, never evaluate
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return String(v.text);
    if ("error" in v) return null;
  }
  return null;
}

const text = (v: unknown): string =>
  v === null || v === undefined
    ? ""
    : v instanceof Date
      ? v.toISOString().slice(0, 10)
      : String(v).trim();

const isRealDate = (y: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
};
const iso = (y: number, m: number, d: number) =>
  `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/**
 * Dates as Excel gives them: a Date cell, an Excel serial number, or text.
 * Text follows Indian order: 31/12/2026, 31-12-2026, 31.12.26, or ISO 2026-12-31.
 */
export function parseSheetDate(v: unknown): string | null {
  if (v instanceof Date)
    return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 10);
  if (typeof v === "number" && Number.isFinite(v) && v > 20_000 && v < 80_000) {
    return new Date(Math.round((v - 25_569) * 86_400_000))
      .toISOString()
      .slice(0, 10);
  }
  if (typeof v !== "string") return null;
  const s = v.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/.exec(s);
  if (m)
    return isRealDate(+m[1], +m[2], +m[3]) ? iso(+m[1], +m[2], +m[3]) : null;
  m = /^(\d{1,2})[/.\-\s](\d{1,2})[/.\-\s](\d{2}|\d{4})$/.exec(s);
  if (m) {
    const year = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return isRealDate(year, +m[2], +m[1]) ? iso(year, +m[2], +m[1]) : null;
  }
  return null;
}

/** 18500, "18,500", "₹ 18,500.50", "Rs. 1200" → number; anything else → null. */
export function parseAmount(v: unknown): number | null {
  if (typeof v === "number")
    return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null;
  if (typeof v !== "string") return null;
  const cleaned = v.replace(/₹|rs\.?|inr/gi, "").replace(/[,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return n <= 100_000_000 ? n : null;
}

export function validateRow(raw: RawRow): RowCheck {
  const title = text(raw.title);
  if (!title) return { row: raw.row, ok: false, error: "missingTitle", title };
  if (title.length > 120)
    return { row: raw.row, ok: false, error: "titleTooLong", title };

  const amount = parseAmount(raw.amount);
  if (amount === null)
    return { row: raw.row, ok: false, error: "badAmount", title };

  const dueDate = parseSheetDate(raw.dueDate);
  if (!dueDate) return { row: raw.row, ok: false, error: "badDate", title };

  const statusText = text(raw.status).toLowerCase();
  if (statusText && !["pending", "paid", "unpaid"].includes(statusText)) {
    return { row: raw.row, ok: false, error: "badStatus", title };
  }

  return {
    row: raw.row,
    ok: true,
    value: {
      title,
      amount,
      dueDate,
      note: text(raw.note).slice(0, 500),
      status: statusText === "paid" ? "paid" : "pending",
    },
  };
}

/** Identity used to detect rows that already exist. */
export const reminderKey = (r: {
  title: string;
  dueDate: string;
  amount: number;
}) => `${r.title.trim().toLowerCase()}|${r.dueDate}|${r.amount.toFixed(2)}`;

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

const HEADER_ALIASES: Record<keyof Omit<RawRow, "row">, string[]> = {
  title: ["title", "name", "particulars", "description", "reminder"],
  amount: ["amount", "amount (₹)", "amount (rs)", "amt", "rs", "₹"],
  dueDate: ["due date", "due", "date", "due on"],
  note: ["note", "notes", "remarks", "remark"],
  status: ["status"],
};

const norm = (v: unknown) => text(v).toLowerCase().replace(/\s+/g, " ");

export class SheetError extends Error {
  constructor(
    public code: "notExcel" | "tooBig" | "noHeader" | "tooManyRows" | "empty",
  ) {
    super(code);
  }
}

/** Reads the first worksheet; the header row is found by its "Title" column. */
export async function parseReminderWorkbook(buffer: Buffer): Promise<RawRow[]> {
  if (buffer.length > MAX_IMPORT_BYTES) throw new SheetError("tooBig");
  // .xlsx files are zip archives ("PK").
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b)
    throw new SheetError("notExcel");

  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  } catch {
    throw new SheetError("notExcel");
  }
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new SheetError("empty");

  // Locate the header row and map columns.
  let headerRow = 0;
  const columns: Partial<Record<keyof typeof HEADER_ALIASES, number>> = {};
  for (let r = 1; r <= Math.min(sheet.rowCount, 15) && !headerRow; r++) {
    const found: typeof columns = {};
    sheet.getRow(r).eachCell((cell, col) => {
      const label = norm(cellValue(cell.value));
      for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
        if (aliases.includes(label))
          found[key as keyof typeof HEADER_ALIASES] = col;
      }
    });
    if (found.title && found.amount && found.dueDate) {
      headerRow = r;
      Object.assign(columns, found);
    }
  }
  if (!headerRow) throw new SheetError("noHeader");

  const rows: RawRow[] = [];
  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const get = (col?: number) =>
      col ? cellValue(row.getCell(col).value) : null;
    const raw: RawRow = {
      row: r,
      title: get(columns.title),
      amount: get(columns.amount),
      dueDate: get(columns.dueDate),
      note: get(columns.note),
      status: get(columns.status),
    };
    // Skip completely empty rows.
    if (
      ![raw.title, raw.amount, raw.dueDate, raw.note, raw.status].some(
        (v) => text(v) !== "",
      )
    )
      continue;
    rows.push(raw);
    if (rows.length > MAX_IMPORT_ROWS) throw new SheetError("tooManyRows");
  }
  if (rows.length === 0) throw new SheetError("empty");
  return rows;
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

const COLUMNS = [
  { header: "Title", key: "title", width: 38 },
  { header: "Amount (₹)", key: "amount", width: 16 },
  { header: "Due date", key: "dueDate", width: 14 },
  { header: "Note", key: "note", width: 40 },
  { header: "Status", key: "status", width: 12 },
];

function styleHeader(sheet: ExcelJS.Worksheet) {
  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1F6F43" },
  };
  header.alignment = { vertical: "middle" };
  header.height = 22;
  sheet.views = [{ state: "frozen", ySplit: 1 }];
}

const utcDate = (isoDate: string) => {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

/** All reminders as a workbook that can be edited and imported again. */
export async function buildRemindersWorkbook(
  reminders: {
    title: string;
    amount: number;
    dueDate: string;
    note: string | null;
    status: "pending" | "paid";
    paidAt: string | null;
  }[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();
  const sheet = workbook.addWorksheet("Reminders");
  sheet.columns = [...COLUMNS, { header: "Paid on", key: "paidOn", width: 14 }];
  styleHeader(sheet);

  for (const r of reminders) {
    sheet.addRow({
      title: r.title,
      amount: r.amount,
      dueDate: utcDate(r.dueDate),
      note: r.note ?? "",
      status: r.status === "paid" ? "Paid" : "Pending",
      paidOn: r.paidAt ? new Date(r.paidAt) : null,
    });
  }
  sheet.getColumn("amount").numFmt = "#,##0.00";
  sheet.getColumn("dueDate").numFmt = "dd/mm/yyyy";
  sheet.getColumn("paidOn").numFmt = "dd/mm/yyyy";
  sheet.autoFilter = { from: "A1", to: "F1" };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

/** Empty template: header + formatting + an Instructions sheet. */
export async function buildTemplateWorkbook(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Reminders");
  sheet.columns = COLUMNS;
  styleHeader(sheet);
  sheet.getColumn("amount").numFmt = "#,##0.00";
  sheet.getColumn("dueDate").numFmt = "dd/mm/yyyy";
  for (let r = 2; r <= MAX_IMPORT_ROWS + 1; r++) {
    sheet.getCell(`E${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: ['"Pending,Paid"'],
    };
  }

  const help = workbook.addWorksheet("Instructions");
  help.getColumn(1).width = 22;
  help.getColumn(2).width = 80;
  const lines: [string, string][] = [
    [
      "How to use",
      "Fill the “Reminders” sheet, save, then upload it in Payment reminders → Import from Excel.",
    ],
    [
      "Title",
      "Required. Who or what the payment is for, e.g. Distributor – Amul.",
    ],
    ["Amount (₹)", "Required. A number, e.g. 18500 (commas and ₹ are fine)."],
    [
      "Due date",
      "Required. dd/mm/yyyy, e.g. 31/12/2026 (or a normal Excel date).",
    ],
    ["Note", "Optional."],
    ["Status", "Optional: Pending (default) or Paid."],
    [
      "Rules",
      `Up to ${MAX_IMPORT_ROWS} rows. Rows already in the app (same title, date and amount) are skipped. Keep the header row.`,
    ],
    [
      "Example",
      "Distributor – Amul  |  18500  |  05/12/2026  |  Monthly dairy bill  |  Pending",
    ],
  ];
  lines.forEach(([a, b], i) => {
    help.getCell(i + 1, 1).value = a;
    help.getCell(i + 1, 1).font = { bold: true };
    help.getCell(i + 1, 2).value = b;
    help.getCell(i + 1, 2).alignment = { wrapText: true, vertical: "top" };
  });
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
