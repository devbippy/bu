"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useMemo, useState } from "react";
import { addDays, daysInMonth, formatDate, formatTime, formatTimeRange, monthGrid, MONTHS, parse, parseMonthKey, shiftMonthKey, startOfWeek, weekday, WEEKDAYS, ymd } from "@/lib/dates";
import { holidaysFor, isRedHoliday, type Holiday } from "@/lib/holidays";
import { moonPhasesForMonth, PHASE_LABEL } from "@/lib/moon";
import { isAdmin } from "@/lib/permissions";
import type { Occurrence } from "@/lib/types";
import { useApp } from "../AppProvider";
import { Avatar } from "../ui/Avatar";
import { MoonIcon } from "../ui/MoonIcon";
import { isBirthdayOcc, placeOf, relWhen, RsvpPill, Ticket, useRsvp } from "./bits";

function useHolidayMap(years: number[]) {
  const { settings } = useApp();
  const key = years.join(",");
  return useMemo(() => {
    const map = new Map<string, Holiday[]>();
    [...new Set(key.split(",").map(Number))].forEach((y) =>
      holidaysFor(y, { ph: settings.show_ph_holidays, pride: settings.show_pride_dates }).forEach((h) => map.set(h.date, [...(map.get(h.date) ?? []), h])),
    );
    return map;
  }, [key, settings.show_ph_holidays, settings.show_pride_dates]);
}

/* ───────────── upcoming: featured tickets + agenda ───────────── */

function AgendaRow({ o }: { o: Occurrence }) {
  const { setModal, colorOf, categoryOf } = useApp();
  const r = useRsvp(o);
  const cat = categoryOf(o.event);
  const where = placeOf(o);
  return (
    <li className={`ag-row ${o.event.status === "pending" ? "is-pending" : ""}`} style={{ ["--c" as string]: colorOf(o.event) }}>
      <i className="sq" aria-hidden />
      <div className="ag-main">
        <button className="ag-title stretch" onClick={() => setModal({ kind: "event", occurrence: o })}>
          {o.virtual === "birthday" && "🎂 "}{o.event.title}
        </button>
        <span className="ag-meta">
          {o.event.status === "pending" && <b className="red">Pending review · </b>}
          {formatTimeRange(o.event.start_time, o.event.end_time)}
          {where && ` · ${where}`}
          {cat && ` · ${cat.name}`}
        </span>
      </div>
      {o.event.cover_url && <img className="ag-thumb" src={o.event.cover_url} alt="" />}
      {r.can && r.going.length > 0 && <span className="ag-going">{r.going.length} going</span>}
      {!isBirthdayOcc(o, cat) && <RsvpPill o={o} />}
    </li>
  );
}

export function UpcomingView() {
  const { occurrences, today, settings, categoryOf, me, setModal, ready } = useApp();
  const [days, setDays] = useState(45);
  const occ = occurrences(today, addDays(today, days));
  const hol = useHolidayMap([parse(today).y, parse(addDays(today, days)).y]);
  const featured = useMemo(() => {
    const n = Math.max(0, Math.min(4, settings.featured_count ?? 2));
    if (!n) return [];
    const pool = occurrences(today, addDays(today, 30)).filter((o) => o.event.status === "approved" && !isBirthdayOcc(o, categoryOf(o.event)));
    // prefer one-off events over weekly hangouts
    return [...pool.filter((o) => !o.event.recurrence), ...pool.filter((o) => o.event.recurrence)].slice(0, n)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.event.start_time ?? "").localeCompare(b.event.start_time ?? ""));
  }, [occurrences, today, settings.featured_count, categoryOf]);

  const groups = useMemo(() => {
    const g = new Map<string, Occurrence[]>();
    occ.forEach((o) => {
      const d = o.date < today ? today : o.date;
      g.set(d, [...(g.get(d) ?? []), o]);
    });
    // red-letter holidays get a row even with no events
    hol.forEach((hs, d) => { if (d >= today && d <= addDays(today, days) && hs.some(isRedHoliday) && !g.has(d)) g.set(d, []); });
    return [...g.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [occ, today, hol, days]);

  if (!ready) return <SkeletonList />;

  return (
    <>
      {featured.length > 0 && (
        <div className="tickets">{featured.map((o) => <Ticket key={o.key} o={o} />)}</div>
      )}
      {groups.length === 0 && (
        <div className="empty">
          <p>Nothing coming up{me ? "" : " yet"} for these filters.</p>
          {me && <button className="btn btn-line btn-small" onClick={() => setModal({ kind: "form", date: today })}>Plan something</button>}
        </div>
      )}
      <div className="agenda">
        {groups.map(([d, list]) => {
          const hs = hol.get(d) ?? [];
          const red = weekday(d) === 0 || hs.some(isRedHoliday);
          return (
            <section key={d} className="ag-day" aria-label={formatDate(d, { weekday: true })}>
              <div className={`ag-date ${red ? "is-red" : ""} ${d === today ? "is-today" : ""}`}>
                <b className="x">{Number(d.slice(8))}</b>
                <span>{WEEKDAYS[weekday(d)]} · {MONTHS[parse(d).m - 1].slice(0, 3)}</span>
                {(d === today || d === addDays(today, 1)) && <small>{relWhen(today, d)}</small>}
              </div>
              <div>
                {hs.map((h) => <div key={h.name} className={`ag-hol ${isRedHoliday(h) ? "" : "muted"}`}>{h.kind === "pride" ? "🏳️‍🌈" : "●"} {h.name}</div>)}
                <ul className="ag-list">{list.map((o) => <AgendaRow key={o.key} o={o} />)}</ul>
              </div>
            </section>
          );
        })}
      </div>
      <div className="center"><button className="btn btn-line" onClick={() => setDays(days + 45)}>Show more</button></div>
    </>
  );
}

function SkeletonList() {
  return (
    <div aria-busy="true" aria-label="Loading events">
      <div className="tickets"><div className="skel" style={{ height: 210 }} /><div className="skel" style={{ height: 210 }} /></div>
      {[0, 1, 2, 3].map((i) => <div key={i} className="skel" style={{ height: 64, marginBottom: 12 }} />)}
    </div>
  );
}

/* ───────────── month ───────────── */

export function MonthView({ mk, onMonth }: { mk: string; onMonth: (mk: string) => void }) {
  const { settings, monthSettings, occurrences, setModal, today, me, colorOf } = useApp();
  const { y, m } = parseMonthKey(mk);
  const ms = monthSettings.find((x) => x.month_key === mk);
  const weeks = monthGrid(y, m);
  const from = ymd(y, m, 1), to = ymd(y, m, daysInMonth(y, m));
  const occ = occurrences(from, to);
  const byDay = useMemo(() => {
    const map = new Map<string, Occurrence[]>();
    for (const o of occ) {
      for (let d = o.date < from ? from : o.date; d <= o.endDate && d <= to; d = addDays(d, 1)) {
        map.set(d, [...(map.get(d) ?? []), o]);
      }
    }
    return map;
  }, [occ, from, to]);
  const hol = useHolidayMap([y]);
  const moons = settings.show_moon_phases ? moonPhasesForMonth(y, m, settings.timezone) : [];
  const moonByDay = new Map(moons.map((x) => [x.date, x]));

  return (
    <>
      <div className="mhead">
        <h2 className="x">{MONTHS[m - 1]} <span>{y}</span></h2>
        {mk !== today.slice(0, 7) && <button className="btn btn-line btn-small" onClick={() => onMonth(today.slice(0, 7))}>Today</button>}
        <button className="round" aria-label="Previous month" onClick={() => onMonth(shiftMonthKey(mk, -1))}>←</button>
        <button className="round" aria-label="Next month" onClick={() => onMonth(shiftMonthKey(mk, 1))}>→</button>
      </div>
      {ms?.image_url && (
        <figure className="mbanner" style={{ margin: "0 0 16px" }}>
          <img src={ms.image_url} alt={ms.caption ?? `${MONTHS[m - 1]} featured image`} />
          {(ms.caption || ms.credit) && <figcaption>{ms.caption && <b>{ms.caption}</b>}{ms.credit && <span>{ms.credit}</span>}</figcaption>}
          {me && <Link className="round" href={`/dashboard?tab=images&month=${mk}`}>{isAdmin(me) ? "Change image" : "Suggest an image"}</Link>}
        </figure>
      )}
      <div className="mgrid" role="grid" aria-label={`${MONTHS[m - 1]} ${y}`}>
        {WEEKDAYS.map((w, i) => <div key={w} role="columnheader" className={`mwd ${i === 0 ? "sun" : ""}`}>{w}</div>)}
        {weeks.flat().map((d, i) => {
          if (!d) return <div key={`e${i}`} className="mcell out" aria-hidden />;
          const hs = hol.get(d) ?? [];
          const red = i % 7 === 0 || hs.some(isRedHoliday);
          const list = byDay.get(d) ?? [];
          const moon = moonByDay.get(d);
          return (
            <div
              key={d} role="gridcell" tabIndex={0}
              className={`mcell ${d === today ? "today" : ""} ${d < today ? "past" : ""}`}
              onClick={() => setModal({ kind: "day", date: d })}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setModal({ kind: "day", date: d }))}
              aria-label={`${formatDate(d, { weekday: true })}${hs.length ? `, ${hs.map((h) => h.name).join(", ")}` : ""}, ${list.length} event${list.length === 1 ? "" : "s"}`}
            >
              <div className="mtop">
                <span className={`mnum ${red ? "red" : ""}`}>{Number(d.slice(8))}</span>
                {moon && <span className="mmoon" title={`${PHASE_LABEL[moon.phase]} · ${formatTime(moon.time)}`}><MoonIcon phase={moon.phase} size={15} /></span>}
              </div>
              {hs.map((h) => <div key={h.name} className={`mhol ${isRedHoliday(h) ? "" : "soft"}`}>{h.name}</div>)}
              {list.slice(0, 3).map((o) => {
                const cont = o.date !== d;
                return (
                  <button key={o.key} className={`mchip ${o.event.status === "pending" ? "pending" : ""}`} style={{ ["--c" as string]: colorOf(o.event) }}
                    title={`${o.event.title}${o.event.start_time ? ` · ${formatTime(o.event.start_time)}` : ""}${o.event.status === "pending" ? " (pending review)" : ""}`}
                    onClick={(e) => { e.stopPropagation(); setModal({ kind: "event", occurrence: o }); }}>
                    {o.event.start_time && !cont && <span className="t">{formatTime(o.event.start_time).replace(":00", "").replace(" ", "").toLowerCase()}</span>}
                    <span className="n">{o.virtual === "birthday" && "🎂 "}{o.event.title}</span>
                  </button>
                );
              })}
              {list.length > 3 && <span className="more">+{list.length - 3} more</span>}
              <div className="mdots" aria-hidden>{list.slice(0, 4).map((o) => <i key={o.key} style={{ ["--c" as string]: colorOf(o.event) }} />)}</div>
            </div>
          );
        })}
      </div>
      {moons.length > 0 && (
        <div className="moonstrip" aria-label="Moon phases">
          {moons.map((x) => <span key={x.date + x.phase}><MoonIcon phase={x.phase} size={18} /><b>{PHASE_LABEL[x.phase]}</b> {formatDate(x.date, { short: true })}, {formatTime(x.time)}</span>)}
        </div>
      )}
    </>
  );
}

/* ───────────── week ───────────── */

export function WeekView({ anchor, onAnchor }: { anchor: string; onAnchor: (d: string) => void }) {
  const { occurrences, today, setModal, colorOf } = useApp();
  const start = startOfWeek(anchor);
  const end = addDays(start, 6);
  const occ = occurrences(start, end);
  const hol = useHolidayMap([parse(start).y, parse(end).y]);
  return (
    <>
      <div className="mhead">
        <h2 className="x">{formatDate(start, { short: true })} – {formatDate(end, { short: true })}</h2>
        {(today < start || today > end) && <button className="btn btn-line btn-small" onClick={() => onAnchor(today)}>This week</button>}
        <button className="round" aria-label="Previous week" onClick={() => onAnchor(addDays(start, -7))}>←</button>
        <button className="round" aria-label="Next week" onClick={() => onAnchor(addDays(start, 7))}>→</button>
      </div>
      <div className="week">
        {Array.from({ length: 7 }, (_, i) => {
          const d = addDays(start, i);
          const list = occ.filter((o) => o.date <= d && o.endDate >= d);
          const hs = hol.get(d) ?? [];
          const red = i === 0 || hs.some(isRedHoliday);
          return (
            <div key={d} className={`week-day ${d === today ? "is-today" : ""}`}>
              <button className="week-head" onClick={() => setModal({ kind: "day", date: d })} aria-label={`${formatDate(d, { weekday: true })}, open day`}>
                <span className={red ? "red" : ""}>{WEEKDAYS[i].toUpperCase()}</span>
                <b className={red && d !== today ? "red" : ""}>{Number(d.slice(8))}</b>
              </button>
              <div className="week-list">
                {hs.map((h) => <div key={h.name} className={`hol hol-${h.kind}`}>{h.name}</div>)}
                {list.length === 0 && hs.length === 0 && <span className="muted small">—</span>}
                {list.map((o) => (
                  <button key={o.key} className="wk-ev tint" style={{ ["--c" as string]: colorOf(o.event) }} onClick={() => setModal({ kind: "event", occurrence: o })}>
                    <small>{o.event.start_time ? formatTime(o.event.start_time) : "All day"}</small>
                    <b>{o.virtual === "birthday" && "🎂 "}{o.event.title}</b>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ───────────── birthdays ───────────── */

export function BirthdaysView() {
  const { occurrences, today, me, setModal, categoryOf } = useApp();
  const y = parse(today).y;
  const all = occurrences(ymd(y, 1, 1), ymd(y, 12, 31), { unfiltered: true }).filter((o) => isBirthdayOcc(o, categoryOf(o.event)));
  return (
    <>
      <div className="mhead">
        <h2 className="x">Birthdays <span>{y}</span></h2>
        {me && <button className="btn btn-line btn-small" onClick={() => setModal({ kind: "profile" })}>{me.birthday ? "Edit my birthday" : "Add my birthday"}</button>}
      </div>
      <p className="muted" style={{ marginTop: -4 }}>Members share their birthday from their profile and choose whether it&apos;s public. Birth years stay hidden unless someone opts in.</p>
      <div className="bdgrid">
        {MONTHS.map((name, i) => {
          const list = all.filter((o) => parse(o.date).m === i + 1);
          return (
            <div key={name} className={`bdmonth ${parse(today).m === i + 1 ? "is-now" : ""}`}>
              <h3 className="x">{name}</h3>
              {list.length === 0 ? <span className="muted small">—</span> : (
                <ul>
                  {list.map((o) => (
                    <li key={o.key}>
                      <button onClick={() => setModal({ kind: "event", occurrence: o })}>
                        <span className="bdday">{Number(o.date.slice(8))}</span>
                        <Avatar src={o.virtual ? o.event.cover_url : null} name={o.event.host_name ?? o.event.title} size={28} />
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
    </>
  );
}

/* ───────────── memories ───────────── */

export function MemoriesView() {
  const { occurrences, today, setModal, rsvps, categoryOf, colorOf } = useApp();
  const past = occurrences(addDays(today, -730), addDays(today, -1))
    .filter((o) => !o.virtual && !o.event.recurrence && !isBirthdayOcc(o, categoryOf(o.event)))
    .reverse();
  return (
    <>
      <div className="mhead"><h2 className="x">Memories</h2></div>
      <p className="muted" style={{ marginTop: -4 }}>Past events stay here: what happened, who came, and the photos everyone added.</p>
      {past.length === 0 && <p className="empty">No past events yet. Make some memories ✨</p>}
      <div className="memgrid">
        {past.map((o) => {
          const went = rsvps.filter((r) => r.event_id === o.event.id && r.occurrence_date === o.date && r.status === "going");
          return (
            <button key={o.key} className="memcard tint" style={{ ["--c" as string]: colorOf(o.event) }} onClick={() => setModal({ kind: "event", occurrence: o })}>
              <div className="memcard-img">
                {o.event.cover_url ? <img src={o.event.cover_url} alt="" /> : <span>{categoryOf(o.event)?.emoji ?? "📅"}</span>}
              </div>
              <div className="memcard-body">
                <small>{formatDate(o.date, { year: true, short: true })}</small>
                <b>{o.event.title}</b>
                {went.length > 0 && (
                  <div className="stack">
                    {went.slice(0, 5).map((r) => <Avatar key={r.user_id} src={r.avatar_url} name={r.username} size={24} />)}
                    <span className="muted small">{went.length} went</span>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </>
  );
}
