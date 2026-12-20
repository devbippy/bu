"use client";
/* eslint-disable @next/next/no-img-element */
import { useMemo, useState } from "react";
import { addDays, diffDays, formatDate, formatTimeRange, MONTHS, parse, startOfWeek, WEEKDAYS, ymd } from "@/lib/dates";
import { holidaysFor } from "@/lib/holidays";
import type { Occurrence } from "@/lib/types";
import { useApp } from "../AppProvider";
import { Avatar } from "../ui/Avatar";

function OccRow({ o, showDate }: { o: Occurrence; showDate?: boolean }) {
  const { setModal, colorOf, categoryOf, rsvps } = useApp();
  const going = rsvps.filter((r) => r.event_id === o.event.id && r.occurrence_date === o.date && r.status === "going").length;
  const cat = categoryOf(o.event);
  return (
    <button className="occrow" style={{ ["--c" as string]: colorOf(o.event) }} onClick={() => setModal({ kind: "event", occurrence: o })}>
      <span className="occrow-thumb">
        {o.virtual === "birthday" ? <span>🎂</span> : o.event.cover_url ? <img src={o.event.cover_url} alt="" /> : <span>{cat?.emoji ?? "📅"}</span>}
      </span>
      <span className="occrow-main">
        <b>{o.event.status === "pending" && "⏳ "}{o.event.title}</b>
        <small>
          {showDate && `${formatDate(o.date, { weekday: true, short: true })} · `}
          {formatTimeRange(o.event.start_time, o.event.end_time)}
          {o.event.location_value && ` · ${o.event.location_value}`}
        </small>
      </span>
      <span className="occrow-meta">
        {cat && <span className="tag" style={{ ["--c" as string]: cat.color }}>{cat.name}</span>}
        {o.event.rsvp_enabled && going > 0 && <span className="muted small">{going} going</span>}
      </span>
    </button>
  );
}

export function WeekView({ anchor, onAnchor }: { anchor: string; onAnchor: (d: string) => void }) {
  const { occurrences, today, settings, setModal } = useApp();
  const start = startOfWeek(anchor);
  const end = addDays(start, 6);
  const occ = occurrences(start, end);
  const hol = holidaysFor(parse(start).y, { ph: settings.show_ph_holidays, pride: settings.show_pride_dates })
    .concat(parse(end).y !== parse(start).y ? holidaysFor(parse(end).y, { ph: settings.show_ph_holidays, pride: settings.show_pride_dates }) : []);
  return (
    <section className="panel">
      <div className="panel-head">
        <button className="btn btn-light btn-small" onClick={() => onAnchor(addDays(start, -7))}>‹ Prev</button>
        <h2>{formatDate(start, { short: true })} – {formatDate(end, { short: true, year: true })}</h2>
        <button className="btn btn-light btn-small" onClick={() => onAnchor(addDays(start, 7))}>Next ›</button>
      </div>
      <div className="week">
        {Array.from({ length: 7 }, (_, i) => {
          const d = addDays(start, i);
          const list = occ.filter((o) => o.date <= d && o.endDate >= d);
          const hs = hol.filter((h) => h.date === d);
          return (
            <div key={d} className={`week-day ${d === today ? "is-today" : ""}`}>
              <button className="week-head" onClick={() => setModal({ kind: "day", date: d })}>
                <span className={i === 0 ? "red" : ""}>{WEEKDAYS[i].toUpperCase()}</span>
                <b className={i === 0 || hs.some((h) => h.kind === "regular" || h.kind === "special") ? "red" : ""}>{Number(d.slice(8))}</b>
              </button>
              {hs.map((h) => <div key={h.name} className={`hol hol-${h.kind}`}>{h.name}</div>)}
              <div className="week-list">
                {list.length === 0 ? <span className="muted small">—</span> : list.map((o) => <OccRow key={o.key} o={o} />)}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function AgendaView() {
  const { occurrences, today } = useApp();
  const [days, setDays] = useState(60);
  const occ = occurrences(today, addDays(today, days));
  const groups = useMemo(() => {
    const g = new Map<string, Occurrence[]>();
    occ.forEach((o) => {
      const d = o.date < today ? today : o.date;
      g.set(d, [...(g.get(d) ?? []), o]);
    });
    return [...g.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [occ, today]);
  return (
    <section className="panel">
      <div className="panel-head"><h2>Upcoming events</h2><span className="muted">next {days} days</span></div>
      {groups.length === 0 && <p className="empty">No upcoming events match your filters.</p>}
      <div className="agenda">
        {groups.map(([d, list]) => (
          <div key={d} className="agenda-day">
            <div className="agenda-date">
              <b>{Number(d.slice(8))}</b>
              <span>{MONTHS[parse(d).m - 1].slice(0, 3).toUpperCase()}</span>
              <small>{d === today ? "Today" : diffDays(today, d) === 1 ? "Tomorrow" : formatDate(d, { weekday: true, short: true }).split(",")[0]}</small>
            </div>
            <div className="agenda-list">{list.map((o) => <OccRow key={o.key} o={o} />)}</div>
          </div>
        ))}
      </div>
      <div className="center"><button className="btn btn-light" onClick={() => setDays(days + 60)}>Show more</button></div>
    </section>
  );
}

export function BirthdaysView() {
  const { occurrences, today, me, setModal, categoryOf } = useApp();
  const y = parse(today).y;
  const all = occurrences(ymd(y, 1, 1), ymd(y, 12, 31), { unfiltered: true }).filter(
    (o) => o.virtual === "birthday" || /birthday/i.test(categoryOf(o.event)?.name ?? ""),
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>🎂 Birthdays {y}</h2>
        {me && <button className="btn btn-small" onClick={() => setModal({ kind: "profile" })}>{me.birthday ? "Edit my birthday" : "Add my birthday"}</button>}
      </div>
      <p className="muted">Members can share their birthday from their profile and choose whether it&apos;s public. Birth years are never shown unless a member opts in.</p>
      <div className="bdgrid">
        {MONTHS.map((name, i) => {
          const list = all.filter((o) => parse(o.date).m === i + 1);
          return (
            <div key={name} className={`bdmonth ${parse(today).m === i + 1 ? "is-now" : ""}`}>
              <h3>{name}</h3>
              {list.length === 0 ? <span className="muted small">—</span> : (
                <ul>
                  {list.map((o) => (
                    <li key={o.key}>
                      <button onClick={() => setModal({ kind: "event", occurrence: o })}>
                        <span className="bdday">{Number(o.date.slice(8))}</span>
                        <Avatar src={o.virtual ? o.event.cover_url : null} name={o.event.host_name ?? o.event.title} size={24} />
                        <span>{o.event.title.replace(/'s Birthday.*/, "")}</span>
                        {o.date === today && <span>🎉</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function MemoriesView() {
  const { occurrences, today, setModal, rsvps, categoryOf } = useApp();
  const past = occurrences(addDays(today, -730), addDays(today, -1))
    .filter((o) => !o.virtual && !o.event.recurrence && !/birthday/i.test(categoryOf(o.event)?.name ?? ""))
    .reverse();
  return (
    <section className="panel">
      <div className="panel-head"><h2>📸 Memories</h2><span className="muted">our community scrapbook</span></div>
      <p className="muted">Past events stay here forever: what happened, who came, and the photos everyone added.</p>
      {past.length === 0 && <p className="empty">No past events yet. Make some memories! ✨</p>}
      <div className="memgrid">
        {past.map((o) => {
          const went = rsvps.filter((r) => r.event_id === o.event.id && r.occurrence_date === o.date && r.status === "going");
          return (
            <button key={o.key} className="memcard" onClick={() => setModal({ kind: "event", occurrence: o })}>
              <div className="memcard-img">
                {o.event.cover_url ? <img src={o.event.cover_url} alt="" /> : <span>{categoryOf(o.event)?.emoji ?? "📅"}</span>}
              </div>
              <div className="memcard-body">
                <small>{formatDate(o.date, { year: true, short: true })}</small>
                <b>{o.event.title}</b>
                {went.length > 0 && (
                  <div className="stack">
                    {went.slice(0, 5).map((r) => <Avatar key={r.user_id} src={r.avatar_url} name={r.username} size={22} />)}
                    <span className="muted small">{went.length} attended</span>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
