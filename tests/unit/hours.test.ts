import { describe, expect, it } from "vitest";

import { summarizeHours, type WorkingHours } from "@/lib/shop/hours";

const labels = { daily: "Every day", closed: "Closed" };
const day = { open: "08:00", close: "21:00" } as const;

describe("summarizeHours", () => {
  it("collapses identical hours into one 'every day' line", () => {
    const hours: WorkingHours = {
      mon: day,
      tue: day,
      wed: day,
      thu: day,
      fri: day,
      sat: day,
      sun: day,
    };
    const [line, ...rest] = summarizeHours(hours, "en", labels);
    expect(rest).toHaveLength(0);
    expect(line).toMatch(/^Every day: 8:00\s?am – 9:00\s?pm$/i);
  });

  it("groups consecutive days and shows closed days", () => {
    const hours: WorkingHours = {
      mon: day,
      tue: day,
      wed: day,
      thu: day,
      fri: day,
      sat: day,
      sun: null,
    };
    const lines = summarizeHours(hours, "en", labels);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^Mon – Sat: 8:00\s?am – 9:00\s?pm$/i);
    expect(lines[1]).toBe("Sun: Closed");
  });

  it("localizes weekday names for Gujarati", () => {
    const hours: WorkingHours = {
      mon: null,
      tue: day,
      wed: day,
      thu: day,
      fri: day,
      sat: day,
      sun: day,
    };
    const lines = summarizeHours(hours, "gu", { daily: "દરરોજ", closed: "બંધ" });
    expect(lines[0]).toMatch(/બંધ$/);
    expect(lines[0]).not.toMatch(/Mon/);
  });
});
