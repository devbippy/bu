"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { addDays, diffDays, formatDate, formatTimeRange, MONTHS, parse, WEEKDAYS_LONG, weekday, zonedToInstant } from "@/lib/dates";
import { isAdmin } from "@/lib/permissions";
import type { Occurrence } from "@/lib/types";
import { useApp } from "../AppProvider";
import { Avatar } from "../ui/Avatar";

function Countdown({ o }: { o: Occurrence }) {
  const { settings } = useApp();
  const target = useMemo(() => zonedToInstant(o.date, o.event.start_time, settings.timezone).getTime(), [o, settings.timezone]);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return null;
  const ms = Math.max(0, target - now);
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
  if (ms === 0) return <div className="countdown"><b>Happening now</b></div>;
  return (
    <div className="countdown">
      <div><b>{d}</b><span>day{d === 1 ? "" : "s"}</span></div>
      <div><b>{h}</b><span>hr{h === 1 ? "" : "s"}</span></div>
      <div><b>{m}</b><span>min</span></div>
    </div>
  );
}

export function Sidebar() {
  const { today, occurrences, setModal, categories, filters, setFilters, me, events, colorOf, categoryOf } = useApp();
  const { y, m, d } = parse(today);
  const todays = occurrences(today, today);
  const upcoming = occurrences(today, addDays(today, 120), { unfiltered: true });
  const now = Date.now();
  const nextEvent = upcoming.find((o) => {
    if (o.virtual || /birthday/i.test(categoryOf(o.event)?.name ?? "")) return false;
    if (o.event.status !== "approved") return false;
    if (o.date > today) return true;
    // today: only if it hasn't started yet
    return !!o.event.start_time && zonedToInstant(o.date, o.event.start_time).getTime() > now;
  });
  const bdays = upcoming.filter((o) => o.virtual === "birthday" || /birthday/i.test(categoryOf(o.event)?.name ?? "")).slice(0, 6);
  const pending = isAdmin(me) ? events.filter((e) => e.status === "pending").length : 0;

  return (
    <aside className="sidebar">
      <section className="today card">
        <div className="today-tear">
          <div className="today-month">{MONTHS[m - 1].toUpperCase()} {y}</div>
          <div className="today-day">{d}</div>
          <div className="today-wd">{WEEKDAYS_LONG[weekday(today)]}</div>
        </div>
        <div className="today-list">
          <h2>Today</h2>
          {todays.length === 0 ? <p className="muted">Nothing on the calendar today. Perfect day to start a VC? 🎧</p> : (
            <ul>
              {todays.map((o) => (
                <li key={o.key}>
                  <button onClick={() => setModal({ kind: "event", occurrence: o })} style={{ ["--c" as string]: colorOf(o.event) }}>
                    <span className="bar" />
                    <span><b>{o.event.title}</b><small>{formatTimeRange(o.event.start_time, o.event.end_time)}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {pending > 0 && (
        <Link href="/dashboard?tab=review" className="card pending-card">
          <b>{pending}</b> event submission{pending === 1 ? "" : "s"} waiting for review →
        </Link>
      )}

      {nextEvent && (
        <section className="card next-card">
          <h2>Next community event</h2>
          <button className="next-title" onClick={() => setModal({ kind: "event", occurrence: nextEvent })}>
            {categoryOf(nextEvent.event)?.emoji} {nextEvent.event.title}
          </button>
          <p className="muted">{formatDate(nextEvent.date, { weekday: true, short: true })} · {formatTimeRange(nextEvent.event.start_time, nextEvent.event.end_time)}</p>
          <Countdown o={nextEvent} />
        </section>
      )}

      <section className="card bday-card">
        <h2>🎂 Birthday corner</h2>
        {bdays.length === 0 ? <p className="muted">No birthdays in the next few months.</p> : (
          <ul>
            {bdays.map((o) => {
              const n = diffDays(today, o.date);
              return (
                <li key={o.key}>
                  <button onClick={() => setModal({ kind: "event", occurrence: o })}>
                    <Avatar src={o.virtual ? o.event.cover_url : null} name={o.event.host_name ?? o.event.title} size={30} />
                    <span><b>{o.event.title.replace(/'s Birthday.*/, "")}</b><small>{formatDate(o.date, { short: true })}</small></span>
                    <span className={`when ${n === 0 ? "when-today" : ""}`}>{n === 0 ? "Today! 🎉" : n === 1 ? "Tomorrow" : `${n} days`}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {me ? (
          !me.birthday && <button className="linkish" onClick={() => setModal({ kind: "profile" })}>+ Add your birthday</button>
        ) : null}
      </section>

      <section className="card filters">
        <h2>Event types</h2>
        <div className="catlist">
          {categories.map((c) => {
            const on = filters.categories.length === 0 || filters.categories.includes(c.id);
            return (
              <button
                key={c.id} className={`cat ${on ? "" : "cat-off"}`} style={{ ["--c" as string]: c.color }}
                onClick={() => {
                  const cur = filters.categories;
                  // first click isolates a category, later clicks toggle
                  const next = cur.length === 0 ? [c.id] : cur.includes(c.id) ? cur.filter((x) => x !== c.id) : [...cur, c.id];
                  setFilters({ categories: next.length === categories.length ? [] : next });
                }}
              >
                <span className="sw" /> {c.emoji} {c.name}
              </button>
            );
          })}
        </div>
        <div className="row gap-s wrap">
          {filters.categories.length > 0 && <button className="linkish" onClick={() => setFilters({ categories: [] })}>Show all types</button>}
          {me && (
            <label className="check">
              <input type="checkbox" checked={filters.mine} onChange={(e) => setFilters({ mine: e.target.checked })} /> Only my events & RSVPs
            </label>
          )}
        </div>
      </section>
    </aside>
  );
}
