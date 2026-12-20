import { addDays, daysInMonth, weekday, ymd } from "./dates";

export type HolidayKind = "regular" | "special" | "observance" | "pride";

export interface Holiday {
  date: string;
  name: string;
  kind: HolidayKind;
  /** true when the date depends on a yearly proclamation (e.g. Eid) */
  tentative?: boolean;
}

function easter(y: number): string {
  // Anonymous Gregorian algorithm
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymd(y, month, day);
}

function lastWeekdayOfMonth(y: number, m: number, wd: number): string {
  let d = ymd(y, m, daysInMonth(y, m));
  while (weekday(d) !== wd) d = addDays(d, -1);
  return d;
}

// Lunar-calendar holidays need a table. Eid dates are proclaimed yearly by
// the Office of the President, so they are flagged tentative.
const CHINESE_NEW_YEAR: Record<number, string> = {
  2024: "2024-02-10", 2025: "2025-01-29", 2026: "2026-02-17", 2027: "2027-02-06",
  2028: "2028-01-26", 2029: "2029-02-13", 2030: "2030-02-03",
};
const EID_FITR: Record<number, string> = {
  2024: "2024-04-10", 2025: "2025-04-01", 2026: "2026-03-20", 2027: "2027-03-10",
  2028: "2028-02-27", 2029: "2029-02-15", 2030: "2030-02-05",
};
const EID_ADHA: Record<number, string> = {
  2024: "2024-06-17", 2025: "2025-06-06", 2026: "2026-05-27", 2027: "2027-05-16",
  2028: "2028-05-05", 2029: "2029-04-24", 2030: "2030-04-13",
};

export function philippineHolidays(y: number): Holiday[] {
  const e = easter(y);
  const list: Holiday[] = [
    { date: ymd(y, 1, 1), name: "New Year's Day", kind: "regular" },
    { date: ymd(y, 2, 25), name: "EDSA People Power Anniversary", kind: "special" },
    { date: addDays(e, -3), name: "Maundy Thursday", kind: "regular" },
    { date: addDays(e, -2), name: "Good Friday", kind: "regular" },
    { date: addDays(e, -1), name: "Black Saturday", kind: "special" },
    { date: e, name: "Easter Sunday", kind: "observance" },
    { date: ymd(y, 4, 9), name: "Araw ng Kagitingan", kind: "regular" },
    { date: ymd(y, 5, 1), name: "Labor Day", kind: "regular" },
    { date: ymd(y, 6, 12), name: "Independence Day", kind: "regular" },
    { date: ymd(y, 8, 21), name: "Ninoy Aquino Day", kind: "special" },
    { date: lastWeekdayOfMonth(y, 8, 1), name: "National Heroes Day", kind: "regular" },
    { date: ymd(y, 11, 1), name: "All Saints' Day", kind: "special" },
    { date: ymd(y, 11, 2), name: "All Souls' Day", kind: "special" },
    { date: ymd(y, 11, 30), name: "Bonifacio Day", kind: "regular" },
    { date: ymd(y, 12, 8), name: "Immaculate Conception", kind: "special" },
    { date: ymd(y, 12, 24), name: "Christmas Eve", kind: "special" },
    { date: ymd(y, 12, 25), name: "Christmas Day", kind: "regular" },
    { date: ymd(y, 12, 30), name: "Rizal Day", kind: "regular" },
    { date: ymd(y, 12, 31), name: "New Year's Eve", kind: "special" },
  ];
  if (CHINESE_NEW_YEAR[y]) list.push({ date: CHINESE_NEW_YEAR[y], name: "Chinese New Year", kind: "special" });
  if (EID_FITR[y]) list.push({ date: EID_FITR[y], name: "Eid al-Fitr", kind: "regular", tentative: true });
  if (EID_ADHA[y]) list.push({ date: EID_ADHA[y], name: "Eid al-Adha", kind: "regular", tentative: true });
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

export function prideDates(y: number): Holiday[] {
  return [
    { date: ymd(y, 3, 31), name: "Trans Day of Visibility", kind: "pride" as const },
    { date: ymd(y, 4, 26), name: "Lesbian Visibility Day", kind: "pride" as const },
    { date: ymd(y, 5, 17), name: "IDAHOBIT", kind: "pride" as const },
    { date: ymd(y, 6, 1), name: "Pride Month begins 🏳️‍🌈", kind: "pride" as const },
    { date: ymd(y, 6, 28), name: "Stonewall Anniversary", kind: "pride" as const },
    { date: ymd(y, 9, 23), name: "Bi Visibility Day", kind: "pride" as const },
    { date: ymd(y, 10, 8), name: "International Lesbian Day", kind: "pride" as const },
    { date: ymd(y, 10, 11), name: "National Coming Out Day", kind: "pride" as const },
    { date: ymd(y, 11, 20), name: "Trans Day of Remembrance", kind: "pride" as const },
    { date: ymd(y, 12, 1), name: "World AIDS Day", kind: "pride" as const },
  ];
}

export function holidaysFor(y: number, opts: { ph: boolean; pride: boolean }): Holiday[] {
  return [...(opts.ph ? philippineHolidays(y) : []), ...(opts.pride ? prideDates(y) : [])].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

/** A red date on the poster: Sundays and regular/special non-working holidays. */
export function isRedHoliday(h: Holiday): boolean {
  return h.kind === "regular" || h.kind === "special";
}
