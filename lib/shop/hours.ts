export const WEEKDAYS = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** "HH:mm" in 24-hour time, shop-local (Asia/Kolkata). */
export type TimeOfDay = `${number}:${number}`;

export type DayHours = { open: TimeOfDay; close: TimeOfDay } | null;

/** Mirrors `shop_settings.working_hours` (jsonb). `null` = closed that day. */
export type WorkingHours = Record<Weekday, DayHours>;

export type HoursLabels = { daily: string; closed: string };

// 2024-01-01 was a Monday; used only to get localized weekday names.
const MONDAY_UTC = Date.UTC(2024, 0, 1);

export function weekdayName(index: number, locale: string): string {
  return new Intl.DateTimeFormat(`${locale}-IN`, {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(MONDAY_UTC + index * 86_400_000));
}

export function formatTime(time: TimeOfDay, locale: string): string {
  const [h, m] = time.split(":").map(Number);
  return new Intl.DateTimeFormat(`${locale}-IN`, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2024, 0, 1, h, m)));
}

function sameHours(a: DayHours, b: DayHours): boolean {
  if (a === null || b === null) return a === b;
  return a.open === b.open && a.close === b.close;
}

function formatRange(day: DayHours, locale: string, labels: HoursLabels) {
  return day === null
    ? labels.closed
    : `${formatTime(day.open, locale)} – ${formatTime(day.close, locale)}`;
}

/**
 * Collapse weekly hours into short human lines, grouping consecutive days with
 * identical hours. e.g. ["Every day: 8:00 am – 9:00 pm"] or
 * ["Mon – Sat: 8:00 am – 9:00 pm", "Sun: Closed"].
 */
export function summarizeHours(
  hours: WorkingHours,
  locale: string,
  labels: HoursLabels,
): string[] {
  const first = hours[WEEKDAYS[0]];
  if (WEEKDAYS.every((d) => sameHours(hours[d], first))) {
    return [`${labels.daily}: ${formatRange(first, locale, labels)}`];
  }

  const lines: string[] = [];
  let start = 0;
  for (let i = 1; i <= WEEKDAYS.length; i++) {
    const endOfRun =
      i === WEEKDAYS.length ||
      !sameHours(hours[WEEKDAYS[i]], hours[WEEKDAYS[start]]);
    if (!endOfRun) continue;
    const days =
      start === i - 1
        ? weekdayName(start, locale)
        : `${weekdayName(start, locale)} – ${weekdayName(i - 1, locale)}`;
    lines.push(
      `${days}: ${formatRange(hours[WEEKDAYS[start]], locale, labels)}`,
    );
    start = i;
  }
  return lines;
}

// ---------------------------------------------------------------------------
// Open / closed status (shop time zone: Asia/Kolkata)
// ---------------------------------------------------------------------------

export type OpenStatus =
  | { open: true; closesAt: TimeOfDay }
  | {
      open: false;
      /** Next opening time, or null when the shop has no hours set at all. */
      opensAt: TimeOfDay | null;
      /** Weekday index (0 = Mon) of the next opening, or null when it's later today. */
      opensDay: number | null;
    };

const toMinutes = (t: TimeOfDay) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** Weekday index (0 = Mon) and minutes since midnight in India time. */
export function shopClock(now: Date): { dayIndex: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const dayIndex = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(
    get("weekday"),
  );
  return {
    dayIndex,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

/**
 * Is the shop open at `now`? Supports hours past midnight (close <= open,
 * e.g. 18:00–01:00 counts the early hours of the next day).
 */
export function getOpenStatus(hours: WorkingHours, now: Date): OpenStatus {
  const { dayIndex, minutes } = shopClock(now);
  const today = hours[WEEKDAYS[dayIndex]];
  const yesterday = hours[WEEKDAYS[(dayIndex + 6) % 7]];

  if (today) {
    const open = toMinutes(today.open);
    const close = toMinutes(today.close);
    const overnight = close <= open;
    if (overnight ? minutes >= open : minutes >= open && minutes < close) {
      return { open: true, closesAt: today.close };
    }
  }
  if (yesterday) {
    const open = toMinutes(yesterday.open);
    const close = toMinutes(yesterday.close);
    if (close <= open && minutes < close)
      return { open: true, closesAt: yesterday.close };
  }

  if (today && minutes < toMinutes(today.open)) {
    return { open: false, opensAt: today.open, opensDay: null };
  }
  for (let i = 1; i <= 7; i++) {
    const idx = (dayIndex + i) % 7;
    const day = hours[WEEKDAYS[idx]];
    if (day) return { open: false, opensAt: day.open, opensDay: idx };
  }
  return { open: false, opensAt: null, opensDay: null };
}
