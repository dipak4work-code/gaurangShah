import { describe, expect, it } from "vitest";

import {
  daysBetween,
  reminderUrgency,
  remindersForPopup,
  todayIST,
} from "@/lib/admin/reminders";

describe("todayIST", () => {
  it("uses India time, not UTC", () => {
    // 20:00 UTC on 30 Nov = 01:30 IST on 1 Dec
    expect(todayIST(new Date("2026-11-30T20:00:00Z"))).toBe("2026-12-01");
  });
});

describe("reminderUrgency", () => {
  const today = "2026-12-01";
  it.each([
    ["2026-11-28", "overdue"],
    ["2026-12-01", "today"],
    ["2026-12-04", "soon"],
    ["2026-12-05", "later"],
  ] as const)("due %s → %s", (dueDate, expected) => {
    expect(reminderUrgency({ dueDate, status: "pending" }, today)).toBe(
      expected,
    );
  });

  it("paid is never urgent", () => {
    expect(
      reminderUrgency({ dueDate: "2026-11-01", status: "paid" }, today),
    ).toBe("paid");
  });

  it("counts days across month ends", () => {
    expect(daysBetween("2026-11-29", "2026-12-02")).toBe(3);
  });
});

describe("remindersForPopup", () => {
  it("keeps overdue/today/soon pending reminders, most urgent first", () => {
    const list = [
      { id: "later", dueDate: "2026-12-20", status: "pending" as const },
      { id: "soon", dueDate: "2026-12-03", status: "pending" as const },
      { id: "paid", dueDate: "2026-11-20", status: "paid" as const },
      { id: "overdue", dueDate: "2026-11-25", status: "pending" as const },
    ];
    expect(remindersForPopup(list, "2026-12-01").map((r) => r.id)).toEqual([
      "overdue",
      "soon",
    ]);
  });
});
