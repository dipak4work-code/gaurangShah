// @vitest-environment node
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";

import {
  buildRemindersWorkbook,
  buildTemplateWorkbook,
  MAX_IMPORT_ROWS,
  parseAmount,
  parseReminderWorkbook,
  parseSheetDate,
  reminderKey,
  SheetError,
  validateRow,
} from "@/lib/admin/reminder-sheet";

async function sheetBuffer(
  rows: unknown[][],
  header: string[] = ["Title", "Amount", "Due date", "Note", "Status"],
) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sheet1");
  ws.addRow(header);
  rows.forEach((r) => ws.addRow(r as ExcelJS.CellValue[]));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe("parseSheetDate", () => {
  it.each([
    ["31/12/2026", "2026-12-31"],
    ["5-1-2027", "2027-01-05"],
    ["05.01.27", "2027-01-05"],
    ["2026-12-31", "2026-12-31"],
    [new Date(Date.UTC(2026, 11, 31)), "2026-12-31"],
    [46387, "2026-12-31"], // Excel serial number
  ])("%s → %s", (input, expected) => {
    expect(parseSheetDate(input)).toBe(expected);
  });

  it.each(["31/02/2026", "13/13/2026", "tomorrow", "", null, 12])(
    "rejects %s",
    (input) => {
      expect(parseSheetDate(input)).toBeNull();
    },
  );
});

describe("parseAmount", () => {
  it.each([
    [18500, 18500],
    ["18,500", 18500],
    ["₹ 1,200.50", 1200.5],
    ["Rs. 999", 999],
    [0, 0],
  ])("%s → %s", (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });
  it.each(["abc", "-5", -5, "12.345", "", null, Number.NaN])(
    "rejects %s",
    (input) => {
      expect(parseAmount(input)).toBeNull();
    },
  );
});

describe("validateRow", () => {
  const ok = {
    row: 2,
    title: " Amul ",
    amount: "₹ 1,000",
    dueDate: "05/12/2026",
    note: null,
    status: null,
  };

  it("normalizes a good row", () => {
    expect(validateRow(ok)).toEqual({
      row: 2,
      ok: true,
      value: {
        title: "Amul",
        amount: 1000,
        dueDate: "2026-12-05",
        note: "",
        status: "pending",
      },
    });
  });

  it("accepts a Paid status in any case", () => {
    const r = validateRow({ ...ok, status: "PAID" });
    expect(r.ok && r.value.status).toBe("paid");
  });

  it.each([
    [{ title: "" }, "missingTitle"],
    [{ title: "x".repeat(121) }, "titleTooLong"],
    [{ amount: "lots" }, "badAmount"],
    [{ dueDate: "soon" }, "badDate"],
    [{ status: "maybe" }, "badStatus"],
  ])("flags %j as %s", (patch, error) => {
    const r = validateRow({ ...ok, ...patch });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe(error);
  });
});

describe("parseReminderWorkbook", () => {
  it("reads rows, skips blank rows and keeps sheet row numbers", async () => {
    const buf = await sheetBuffer([
      [
        "Distributor – Amul",
        18500,
        new Date(Date.UTC(2026, 11, 5)),
        "Dairy",
        "Pending",
      ],
      [null, null, null, null, null],
      ["Website renewal", "₹999", "29/01/2027", null, "Paid"],
    ]);
    const rows = await parseReminderWorkbook(buf);
    expect(rows.map((r) => r.row)).toEqual([2, 4]);
    const checks = rows.map(validateRow);
    expect(checks.every((c) => c.ok)).toBe(true);
    expect(checks[1].ok && checks[1].value).toMatchObject({
      amount: 999,
      dueDate: "2027-01-29",
      status: "paid",
    });
  });

  it("finds columns by name in any order, ignoring extra columns and case", async () => {
    const buf = await sheetBuffer(
      [["x", 25, "ignored", 100, "1/2/2027"]],
      ["note", "ignored1", "junk", "AMOUNT", "Due Date"],
    );
    // No "title" column → header not recognised.
    await expect(parseReminderWorkbook(buf)).rejects.toMatchObject({
      code: "noHeader",
    });

    const buf2 = await sheetBuffer(
      [[100, "Rent", "1/2/2027", "extra"]],
      ["Amount", "NAME", "due", "Extra"],
    );
    const [row] = await parseReminderWorkbook(buf2);
    expect(validateRow(row)).toMatchObject({
      ok: true,
      value: { title: "Rent", amount: 100, dueDate: "2027-02-01" },
    });
  });

  it("uses the result of a formula instead of evaluating text as a formula", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("S");
    ws.addRow(["Title", "Amount", "Due date"]);
    ws.addRow(['=HYPERLINK("http://evil","x")', 10, "01/01/2027"]);
    ws.getCell("B3").value = { formula: "5+5", result: 10 };
    ws.getCell("A3").value = "Calc";
    ws.getCell("C3").value = "02/01/2027";
    const rows = await parseReminderWorkbook(
      Buffer.from(await wb.xlsx.writeBuffer()),
    );
    expect(rows[0].title).toBe('=HYPERLINK("http://evil","x")'); // stays plain text
    expect(validateRow(rows[1])).toMatchObject({
      ok: true,
      value: { amount: 10 },
    });
  });

  it("rejects non-Excel files, empty sheets, oversize and too many rows", async () => {
    await expect(
      parseReminderWorkbook(Buffer.from("Title,Amount\nA,1")),
    ).rejects.toMatchObject({ code: "notExcel" });
    await expect(
      parseReminderWorkbook(await sheetBuffer([])),
    ).rejects.toMatchObject({ code: "empty" });
    await expect(
      parseReminderWorkbook(Buffer.alloc(3 * 1024 * 1024)),
    ).rejects.toMatchObject({ code: "tooBig" });
    const many = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => [
      `R${i}`,
      1,
      "01/01/2027",
    ]);
    await expect(
      parseReminderWorkbook(await sheetBuffer(many)),
    ).rejects.toBeInstanceOf(SheetError);
  });
});

describe("export → import round trip", () => {
  it("a downloaded file can be uploaded again unchanged", async () => {
    const buf = await buildRemindersWorkbook([
      {
        title: "Distributor – dal & pulses",
        amount: 18500,
        dueDate: "2026-11-27",
        note: "Demo, overdue",
        status: "pending",
        paidAt: null,
      },
      {
        title: "Oil distributor",
        amount: 42000.5,
        dueDate: "2026-12-02",
        note: null,
        status: "paid",
        paidAt: "2026-12-01T10:00:00Z",
      },
    ]);
    const checks = (await parseReminderWorkbook(buf)).map(validateRow);
    expect(checks.map((c) => c.ok && c.value)).toEqual([
      {
        title: "Distributor – dal & pulses",
        amount: 18500,
        dueDate: "2026-11-27",
        note: "Demo, overdue",
        status: "pending",
      },
      {
        title: "Oil distributor",
        amount: 42000.5,
        dueDate: "2026-12-02",
        note: "",
        status: "paid",
      },
    ]);
  });

  it("the blank template has headers, an Instructions sheet and no data rows", async () => {
    const buf = await buildTemplateWorkbook();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Reminders",
      "Instructions",
    ]);
    expect(wb.worksheets[0].getRow(1).values).toEqual([
      undefined,
      "Title",
      "Amount (₹)",
      "Due date",
      "Note",
      "Status",
    ]);
    await expect(parseReminderWorkbook(buf)).rejects.toMatchObject({
      code: "empty",
    });
  });
});

describe("reminderKey", () => {
  it("ignores case, spacing at the ends and float noise", () => {
    expect(
      reminderKey({ title: " Amul ", dueDate: "2026-12-05", amount: 100 }),
    ).toBe(
      reminderKey({ title: "amul", dueDate: "2026-12-05", amount: 100.0 }),
    );
  });
});
