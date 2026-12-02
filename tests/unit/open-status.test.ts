import { describe, expect, it } from "vitest";

import { getOpenStatus, shopClock, type WorkingHours } from "@/lib/shop/hours";

const day = { open: "08:00", close: "21:00" } as const;
const week: WorkingHours = {
  mon: day,
  tue: day,
  wed: day,
  thu: day,
  fri: day,
  sat: day,
  sun: null,
};

// 2026-11-30 is a Monday. Times are given in IST (+05:30).
const ist = (isoLocal: string) => new Date(`${isoLocal}+05:30`);

describe("shopClock", () => {
  it("reads weekday and minutes in India time regardless of host time zone", () => {
    expect(shopClock(ist("2026-11-30T08:15:00"))).toEqual({
      dayIndex: 0,
      minutes: 495,
    });
    // 23:30 UTC Sunday = 05:00 IST Monday
    expect(shopClock(new Date("2026-11-29T23:30:00Z"))).toEqual({
      dayIndex: 0,
      minutes: 300,
    });
  });
});

describe("getOpenStatus", () => {
  it("is open during hours and reports closing time", () => {
    expect(getOpenStatus(week, ist("2026-11-30T10:00:00"))).toEqual({
      open: true,
      closesAt: "21:00",
    });
  });

  it("is closed exactly at closing time", () => {
    expect(getOpenStatus(week, ist("2026-11-30T21:00:00")).open).toBe(false);
  });

  it("before opening, opens later today", () => {
    expect(getOpenStatus(week, ist("2026-11-30T07:00:00"))).toEqual({
      open: false,
      opensAt: "08:00",
      opensDay: null,
    });
  });

  it("after Saturday close, skips closed Sunday to Monday", () => {
    // 2026-12-05 is a Saturday
    expect(getOpenStatus(week, ist("2026-12-05T22:00:00"))).toEqual({
      open: false,
      opensAt: "08:00",
      opensDay: 0,
    });
  });

  it("handles hours that run past midnight", () => {
    const late: WorkingHours = {
      ...week,
      mon: { open: "18:00", close: "01:00" },
    };
    expect(getOpenStatus(late, ist("2026-11-30T23:30:00")).open).toBe(true);
    expect(getOpenStatus(late, ist("2026-12-01T00:30:00"))).toEqual({
      open: true,
      closesAt: "01:00",
    });
  });

  it("reports no opening when no hours are set", () => {
    const none = Object.fromEntries(
      Object.keys(week).map((d) => [d, null]),
    ) as WorkingHours;
    expect(getOpenStatus(none, ist("2026-11-30T10:00:00"))).toEqual({
      open: false,
      opensAt: null,
      opensDay: null,
    });
  });
});
