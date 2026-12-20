"use client";
import { diffDays, formatDate, formatTime, formatTimeRange, MONTHS, parse, weekday, WEEKDAYS } from "@/lib/dates";
import type { Category, Occurrence } from "@/lib/types";
import { useApp } from "../AppProvider";
import { Avatar } from "../ui/Avatar";

export const isBirthdayOcc = (o: Occurrence, cat?: Category | null) => o.virtual === "birthday" || /birthday/i.test(cat?.name ?? "");

/** "Today", "Tomorrow", "In 3 days", "Last week"… */
export function relWhen(today: string, date: string): string {
  const n = diffDays(today, date);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  if (n > 1 && n < 7) return `In ${n} days`;
  if (n >= 7 && n < 14) return "Next week";
  if (n > 0) return `In ${Math.round(n / 7)} weeks`;
  return formatDate(date, { short: true, year: true });
}

export function placeOf(o: Occurrence): string {
  const e = o.event;
  if (e.location_type === "none") return "";
  return e.location_value || (e.location_type === "voice" ? "Voice channel" : e.location_type === "in_person" ? "In person" : e.location_type === "text" ? "Text channel" : "Online");
}

export function useRsvp(o: Occurrence) {
  const { rsvps, me, store, run, toast } = useApp();
  const list = rsvps.filter((r) => r.event_id === o.event.id && r.occurrence_date === o.date);
  const going = list.filter((r) => r.status === "going");
  const mine = list.find((r) => r.user_id === me?.id);
  const set = async (s: "going" | "interested" | "not_going") => {
    if (!me) { toast("Log in with Discord to RSVP.", "error"); return; }
    await run(() => store.setRsvp(o.event.id, o.date, mine?.status === s ? null : s), mine?.status === s ? "RSVP removed" : s === "going" ? "You're in! 🎉" : undefined);
  };
  return { list, going, mine, set, can: o.event.rsvp_enabled && !o.virtual && o.event.status === "approved" };
}

/** The outlined "I'm in" pill; filled once you're going. */
export function RsvpPill({ o, big }: { o: Occurrence; big?: boolean }) {
  const { today, setModal } = useApp();
  const r = useRsvp(o);
  const past = o.endDate < today;
  if (!r.can || past) {
    return <button className={`btn btn-line btn-small lift rsvp-pill`} onClick={() => setModal({ kind: "event", occurrence: o })}>Details</button>;
  }
  const on = r.mine?.status === "going";
  return (
    <button className={`btn ${on ? "" : "btn-line"} ${big ? "" : "btn-small"} lift rsvp-pill`} aria-pressed={on} onClick={() => r.set("going")}>
      {on ? "✓ Going" : "I'm in"}
    </button>
  );
}

/** Category filter chips + "Mine". Shared by every view. */
export function Chips() {
  const { categories, filters, setFilters, me } = useApp();
  const all = filters.categories.length === 0 && !filters.mine;
  return (
    <div className="chips" role="group" aria-label="Filter by event type">
      <button className={`chipf ${all ? "on" : ""}`} aria-pressed={all} onClick={() => setFilters({ categories: [], mine: false })}>All</button>
      {categories.map((c) => {
        const on = filters.categories.includes(c.id);
        return (
          <button key={c.id} className={`chipf ${on ? "on" : ""}`} aria-pressed={on} style={{ ["--c" as string]: c.color }}
            onClick={() => setFilters({ categories: on ? filters.categories.filter((x) => x !== c.id) : [...filters.categories, c.id] })}>
            <i className="sq" /> {c.name}
          </button>
        );
      })}
      {me && (
        <button className={`chipf ${filters.mine ? "on" : ""}`} aria-pressed={filters.mine} onClick={() => setFilters({ mine: !filters.mine })}>
          ★ My events & RSVPs
        </button>
      )}
    </div>
  );
}

export function Ticket({ o }: { o: Occurrence }) {
  const { colorOf, categoryOf, setModal, today } = useApp();
  const cat = categoryOf(o.event);
  const r = useRsvp(o);
  const where = placeOf(o);
  return (
    <article className="ticket tint" style={{ ["--c" as string]: colorOf(o.event) }}>
      <div className="t-cat"><i className="sq" />{cat?.name ?? "Event"}<span className="when">{relWhen(today, o.date)}</span></div>
      <button className="t-title x stretch" onClick={() => setModal({ kind: "event", occurrence: o })}>{o.event.title}</button>
      <div className="t-cut" />
      <dl className="t-meta">
        <div><dt>Date</dt><dd>{shortDay(o.date)}</dd></div>
        <div><dt>Time</dt><dd>{o.event.start_time ? formatTime(o.event.start_time) : "All day"}</dd></div>
        <div><dt>Where</dt><dd>{where || "TBA"}</dd></div>
      </dl>
      <div className="t-foot">
        {r.going.length > 0 && (
          <div className="stack">{r.going.slice(0, 4).map((x) => <Avatar key={x.user_id} src={x.avatar_url} name={x.username} size={26} />)}</div>
        )}
        <span className="going">{r.can ? (r.going.length ? `${r.going.length} going` : "Be the first in") : formatTimeRange(o.event.start_time, o.event.end_time)}</span>
        <RsvpPill o={o} />
      </div>
    </article>
  );
}

/** "Wed 23 Dec" */
export function shortDay(d: string): string {
  const { m, d: day } = parse(d);
  return `${WEEKDAYS[weekday(d)]} ${day} ${MONTHS[m - 1].slice(0, 3)}`;
}
