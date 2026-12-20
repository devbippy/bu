import { addDays, zonedToInstant } from "./dates";
import type { Occurrence } from "./types";

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const dateOnly = (s: string) => s.replace(/-/g, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (m) => `\\${m}`);

function times(o: Occurrence, tz: string) {
  const e = o.event;
  if (!e.start_time) return null;
  const start = zonedToInstant(o.date, e.start_time, tz);
  let end = e.end_time ? zonedToInstant(o.endDate, e.end_time, tz) : new Date(start.getTime() + 3600000);
  if (end <= start) end = new Date(end.getTime() + 86400000); // e.g. 10 PM – 1 AM
  return { start, end };
}

function where(o: Occurrence) {
  const e = o.event;
  return [e.location_value, e.location_url].filter(Boolean).join(" ");
}

export function toICS(o: Occurrence, tz: string, url: string): string {
  const e = o.event;
  const t = times(o, tz);
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bading University//Calendar//EN", "BEGIN:VEVENT",
    `UID:${o.key}@bading-university`, `DTSTAMP:${stamp(new Date())}`,
    t ? `DTSTART:${stamp(t.start)}` : `DTSTART;VALUE=DATE:${dateOnly(o.date)}`,
    t ? `DTEND:${stamp(t.end)}` : `DTEND;VALUE=DATE:${dateOnly(addDays(o.endDate, 1))}`,
    `SUMMARY:${esc(e.title)}`,
    `DESCRIPTION:${esc(`${e.description}\n\n${url}`)}`,
    where(o) ? `LOCATION:${esc(where(o))}` : "",
    `URL:${url}`, "END:VEVENT", "END:VCALENDAR",
  ].filter(Boolean);
  return lines.join("\r\n");
}

export function googleCalendarUrl(o: Occurrence, tz: string, url: string): string {
  const e = o.event;
  const t = times(o, tz);
  const dates = t ? `${stamp(t.start)}/${stamp(t.end)}` : `${dateOnly(o.date)}/${dateOnly(addDays(o.endDate, 1))}`;
  const p = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates, details: `${e.description}\n\n${url}`, location: where(o) });
  return `https://calendar.google.com/calendar/render?${p}`;
}

export function downloadICS(o: Occurrence, tz: string, url: string) {
  const blob = new Blob([toICS(o, tz, url)], { type: "text/calendar" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${o.event.title.replace(/[^\w]+/g, "-").toLowerCase()}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
