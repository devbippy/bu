import { addDays, addMonths, daysInMonth, diffDays, ordinal, parse, startOfWeek, weekday, WEEKDAYS_LONG, ymd } from "./dates";
import type { Birthday, CalEvent, Occurrence, Recurrence } from "./types";

const MAX_STEPS = 5000;

function nthWeekdayOfMonth(y: number, m: number, wd: number, n: number): string | null {
  if (n === 5) {
    let d = ymd(y, m, daysInMonth(y, m));
    while (weekday(d) !== wd) d = addDays(d, -1);
    return d;
  }
  let d = ymd(y, m, 1);
  while (weekday(d) !== wd) d = addDays(d, 1);
  d = addDays(d, 7 * (n - 1));
  return parse(d).m === m ? d : null;
}

/** Yields candidate occurrence start dates in ascending order. */
function* candidates(start: string, r: Recurrence, fromHint: string): Generator<string> {
  const interval = Math.max(1, r.interval || 1);
  if (r.freq === "daily") {
    let i = 0;
    if (!r.count) i = Math.max(0, Math.floor(diffDays(start, fromHint) / interval) - 1);
    for (let steps = 0; steps < MAX_STEPS; steps++, i++) yield addDays(start, i * interval);
    return;
  }
  if (r.freq === "weekly") {
    const days = (r.byWeekday && r.byWeekday.length ? [...r.byWeekday] : [weekday(start)]).sort();
    const ws = startOfWeek(start);
    let w = 0;
    if (!r.count) w = Math.max(0, Math.floor(diffDays(ws, fromHint) / (7 * interval)) - 1);
    for (let steps = 0; steps < MAX_STEPS; steps++, w++) {
      const base = addDays(ws, w * 7 * interval);
      for (const wd of days) {
        const d = addDays(base, wd);
        if (d >= start) yield d;
      }
    }
    return;
  }
  if (r.freq === "monthly") {
    const s = parse(start);
    const wd = weekday(start);
    const n = Math.ceil(s.d / 7); // 5 means "last"
    for (let i = 0; i < MAX_STEPS; i++) {
      if (r.monthlyMode === "nth") {
        const first = addMonths(ymd(s.y, s.m, 1), i * interval);
        const p = parse(first);
        const d = nthWeekdayOfMonth(p.y, p.m, wd, n);
        if (d) yield d;
      } else {
        yield addMonths(start, i * interval);
      }
    }
    return;
  }
  // yearly
  for (let i = 0; i < MAX_STEPS; i++) yield addMonths(start, 12 * i * interval);
}

export function describeRecurrence(r: Recurrence | null, start: string): string {
  if (!r) return "Does not repeat";
  const every = r.interval > 1 ? `Every ${r.interval} ` : "Every ";
  let s = "";
  if (r.freq === "daily") s = r.interval > 1 ? `${every}days` : "Every day";
  if (r.freq === "weekly") {
    const days = (r.byWeekday?.length ? r.byWeekday : [weekday(start)]).map((d) => WEEKDAYS_LONG[d]);
    s = `${r.interval > 1 ? `${every}weeks` : "Every week"} on ${days.join(", ")}`;
  }
  if (r.freq === "monthly") {
    const p = parse(start);
    const unit = r.interval > 1 ? `${every}months` : "Every month";
    if (r.monthlyMode === "nth") {
      const n = Math.ceil(p.d / 7);
      s = `${unit} on the ${n === 5 ? "last" : ordinal(n)} ${WEEKDAYS_LONG[weekday(start)]}`;
    } else s = `${unit} on the ${ordinal(p.d)}`;
  }
  if (r.freq === "yearly") s = r.interval > 1 ? `${every}years` : "Every year";
  if (r.until) s += ` until ${r.until}`;
  if (r.count) s += `, ${r.count} times`;
  return s;
}

/** Occurrences of an event that overlap [from, to] (inclusive). */
export function expandEvent(e: CalEvent, from: string, to: string): Occurrence[] {
  const duration = e.end_date ? Math.max(0, diffDays(e.start_date, e.end_date)) : 0;
  const out: Occurrence[] = [];
  const push = (d: string) => {
    const end = addDays(d, duration);
    if (end >= from && d <= to) out.push({ key: `${e.id}:${d}`, event: e, date: d, endDate: end });
  };
  if (!e.recurrence) {
    push(e.start_date);
    return out;
  }
  const r = e.recurrence;
  const ex = new Set(r.exdates ?? []);
  let n = 0;
  for (const d of candidates(e.start_date, r, addDays(from, -duration))) {
    if (d < e.start_date) continue;
    if (r.until && d > r.until) break;
    if (d > to) break;
    n++;
    if (r.count && n > r.count) break;
    if (!ex.has(d)) push(d);
  }
  return out;
}

export function expandAll(events: CalEvent[], from: string, to: string): Occurrence[] {
  return events
    .flatMap((e) => expandEvent(e, from, to))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.event.start_time ?? "").localeCompare(b.event.start_time ?? ""));
}

/** Member birthdays (from profiles) become virtual yearly all-day occurrences. */
export function birthdayOccurrences(bdays: Birthday[], from: string, to: string, categoryId: string | null): Occurrence[] {
  const out: Occurrence[] = [];
  const y0 = parse(from).y, y1 = parse(to).y;
  for (const b of bdays) {
    const [by, bm, bd] = b.birthday.split("-").map(Number);
    for (let y = y0; y <= y1; y++) {
      const day = Math.min(bd, daysInMonth(y, bm));
      const date = ymd(y, bm, day);
      if (date < from || date > to) continue;
      const age = by > 1900 ? y - by : null;
      const event: CalEvent = {
        id: `bday-${b.user_id ?? b.name}`,
        title: `${b.name}'s Birthday${age ? ` (${age})` : ""}`,
        cover_url: b.avatar_url,
        description: `Happy birthday, **${b.name}**! 🎂 Drop a greeting in the server.`,
        start_date: date, end_date: null, start_time: null, end_time: null,
        category_id: categoryId, color: null, host_user_id: b.user_id, host_name: b.name,
        location_type: "none", location_value: null, location_url: null,
        rsvp_enabled: false, visibility: "everyone", visible_roles: [], reminders: [], attachments: [],
        recurrence: null, status: "approved", rejection_reason: null, created_by: b.user_id,
        created_by_name: b.name, created_at: "", updated_at: "",
      };
      out.push({ key: `${event.id}:${date}`, event, date, endDate: date, virtual: "birthday" });
    }
  }
  return out;
}
