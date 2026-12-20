// All calendar math is done on plain "YYYY-MM-DD" strings, using UTC Date
// objects internally so the user's browser timezone never shifts a day.

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const pad = (n: number) => String(n).padStart(2, "0");

export function ymd(y: number, m: number, d: number): string {
  // m is 1-based
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function parse(date: string): { y: number; m: number; d: number } {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m, d };
}

export function toUTC(date: string): Date {
  const { y, m, d } = parse(date);
  return new Date(Date.UTC(y, m - 1, d));
}

export function fromUTC(dt: Date): string {
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function addDays(date: string, n: number): string {
  const dt = toUTC(date);
  dt.setUTCDate(dt.getUTCDate() + n);
  return fromUTC(dt);
}

export function addMonths(date: string, n: number): string {
  const { y, m, d } = parse(date);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const dim = daysInMonth(target.getUTCFullYear(), target.getUTCMonth() + 1);
  return ymd(target.getUTCFullYear(), target.getUTCMonth() + 1, Math.min(d, dim));
}

export function diffDays(a: string, b: string): number {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 86400000);
}

export function weekday(date: string): number {
  return toUTC(date).getUTCDay();
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function monthKey(y: number, m: number): string {
  return `${y}-${pad(m)}`;
}

export function parseMonthKey(key: string): { y: number; m: number } {
  const [y, m] = key.split("-").map(Number);
  return { y, m };
}

export function shiftMonthKey(key: string, n: number): string {
  const { y, m } = parseMonthKey(key);
  const dt = new Date(Date.UTC(y, m - 1 + n, 1));
  return monthKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1);
}

/** Weeks (arrays of 7 dates or null) for a Sunday-first month grid. */
export function monthGrid(y: number, m: number): (string | null)[][] {
  const first = ymd(y, m, 1);
  const lead = weekday(first);
  const dim = daysInMonth(y, m);
  const cells: (string | null)[] = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= dim; d++) cells.push(ymd(y, m, d));
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export function startOfWeek(date: string): string {
  return addDays(date, -weekday(date));
}

/** Today's date in the given IANA timezone (defaults to Manila). */
export function todayIn(tz = "Asia/Manila"): string {
  return dateInTz(new Date(), tz);
}

export function dateInTz(instant: Date, tz = "Asia/Manila"): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(instant);
  return parts; // en-CA gives YYYY-MM-DD
}

/** Convert a wall-clock date+time in `tz` into a real instant. */
export function zonedToInstant(date: string, time: string | null, tz = "Asia/Manila"): Date {
  const { y, m, d } = parse(date);
  const [hh, mm] = (time ?? "00:00").split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const offset = tzOffsetMs(new Date(guess), tz);
  return new Date(guess - offset);
}

function tzOffsetMs(instant: Date, tz: string): number {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const p: Record<string, number> = {};
  for (const part of f.formatToParts(instant)) if (part.type !== "literal") p[part.type] = Number(part.value);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUTC - instant.getTime();
}

export function formatTime(t: string | null): string {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${pad(m)} ${suffix}`;
}

export function formatTimeRange(start: string | null, end: string | null): string {
  if (!start) return "All day";
  return end ? `${formatTime(start)} – ${formatTime(end)}` : formatTime(start);
}

export function formatDate(date: string, opts: { weekday?: boolean; year?: boolean; short?: boolean } = {}): string {
  const { y, m, d } = parse(date);
  const month = opts.short ? MONTHS[m - 1].slice(0, 3) : MONTHS[m - 1];
  let s = `${month} ${d}`;
  if (opts.year) s += `, ${y}`;
  if (opts.weekday) s = `${(opts.short ? WEEKDAYS : WEEKDAYS_LONG)[weekday(date)]}, ${s}`;
  return s;
}

export function formatRange(start: string, end: string | null): string {
  if (!end || end === start) return formatDate(start, { weekday: true, year: true });
  const a = parse(start), b = parse(end);
  if (a.y === b.y && a.m === b.m) return `${MONTHS[a.m - 1]} ${a.d}–${b.d}, ${a.y}`;
  if (a.y === b.y) return `${formatDate(start, { short: true })} – ${formatDate(end, { short: true })}, ${a.y}`;
  return `${formatDate(start, { short: true, year: true })} – ${formatDate(end, { short: true, year: true })}`;
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function relativeDays(from: string, to: string): string {
  const n = diffDays(from, to);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}
