"use client";
import Link from "next/link";
import { useMemo } from "react";
import { addDays, diffDays, formatDate, monthGrid, MONTHS, parse, parseMonthKey, shiftMonthKey, WEEKDAYS, ymd, daysInMonth } from "@/lib/dates";
import { holidaysFor, isRedHoliday } from "@/lib/holidays";
import { isAdmin } from "@/lib/permissions";
import type { Occurrence } from "@/lib/types";
import { useApp } from "../AppProvider";
import { Avatar } from "../ui/Avatar";
import { isBirthdayOcc } from "./bits";

/** The right rail: tinted mini month, birthdays, holidays. */
export function Sidebar({ mk, onMonth }: { mk: string; onMonth: (mk: string) => void }) {
  const { today, occurrences, setModal, me, events, colorOf, categoryOf, settings } = useApp();
  const { y, m } = parseMonthKey(mk);
  const weeks = monthGrid(y, m);
  const monthOcc = occurrences(ymd(y, m, 1), ymd(y, m, daysInMonth(y, m)));
  const firstByDay = useMemo(() => {
    const map = new Map<string, Occurrence>();
    for (const o of monthOcc) if (!map.has(o.date)) map.set(o.date, o);
    return map;
  }, [monthOcc]);
  const reds = useMemo(() => new Set(holidaysFor(y, { ph: settings.show_ph_holidays, pride: false }).filter(isRedHoliday).map((h) => h.date)), [y, settings.show_ph_holidays]);

  const upcoming = occurrences(today, addDays(today, 120), { unfiltered: true });
  const bdays = upcoming.filter((o) => isBirthdayOcc(o, categoryOf(o.event))).slice(0, 4);
  const ty = parse(today).y;
  const holidays = useMemo(
    () => [...holidaysFor(ty, { ph: settings.show_ph_holidays, pride: settings.show_pride_dates }), ...holidaysFor(ty + 1, { ph: settings.show_ph_holidays, pride: settings.show_pride_dates })]
      .filter((h) => h.date >= today && h.kind !== "observance").slice(0, 4),
    [ty, today, settings.show_ph_holidays, settings.show_pride_dates],
  );
  const pending = isAdmin(me) ? events.filter((e) => e.status === "pending").length : 0;

  return (
    <aside className="rail" aria-label="Month at a glance">
      {pending > 0 && (
        <Link href="/dashboard?tab=review" className="pending-card">
          <b className="x">{pending}</b> event submission{pending === 1 ? "" : "s"} waiting for review →
        </Link>
      )}

      <section>
        <div className="r-head">
          <h2 className="x">{MONTHS[m - 1]} {y !== parse(today).y && <small>{y}</small>}</h2>
          <button className="round round-s" aria-label="Previous month" onClick={() => onMonth(shiftMonthKey(mk, -1))}>←</button>
          <button className="round round-s" aria-label="Next month" onClick={() => onMonth(shiftMonthKey(mk, 1))}>→</button>
        </div>
        <div className="mini7" role="grid" aria-label={`${MONTHS[m - 1]} ${y}`}>
          {WEEKDAYS.map((w, i) => <span key={w} className={`w ${i === 0 ? "sun" : ""}`} aria-hidden>{w[0]}</span>)}
          {weeks.flat().map((d, i) => {
            if (!d) return <span key={i} className="mt out" />;
            const o = firstByDay.get(d);
            const past = d < today;
            const cls = d === today ? "today" : past ? "past" : o ? "has" : (i % 7 === 0 || reds.has(d)) ? "red" : "";
            return (
              <button key={d} className={`mt ${cls}`} style={o ? { ["--c" as string]: colorOf(o.event) } : undefined}
                onClick={() => setModal({ kind: "day", date: d })}
                aria-label={`${formatDate(d, { weekday: true })}${o ? ", has events" : ""}`}>
                {Number(d.slice(8))}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <div className="r-head"><h2 className="x">Birthdays</h2></div>
        {bdays.length === 0 ? <p className="r-note">No birthdays in the next few months.</p> : (
          <ul className="r-list">
            {bdays.map((o) => {
              const n = diffDays(today, o.date);
              return (
                <li key={o.key}>
                  <div className="r-row">
                    <Avatar src={o.virtual ? o.event.cover_url : null} name={o.event.host_name ?? o.event.title} size={36} />
                    <div className="r-main">
                      <button className="r-btn stretch" onClick={() => setModal({ kind: "event", occurrence: o })}>
                        <b>{o.event.title.replace(/'s Birthday.*/, "")}</b>
                      </button>
                      <small>{formatDate(o.date, { short: true })}</small>
                    </div>
                    {n === 0 ? <span className="btn btn-acc btn-small">Greet 🎉</span> : <span className="r-when">{n === 1 ? "Tomorrow" : `in ${n} days`}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {me && !me.birthday && <p className="r-note"><button className="linkish" onClick={() => setModal({ kind: "profile" })}>+ Add your birthday</button></p>}
      </section>

      {holidays.length > 0 && (
        <section>
          <div className="r-head"><h2 className="x">Holidays</h2></div>
          <ul className="r-list">
            {holidays.map((h) => (
              <li key={h.date + h.name}>
                <div className="r-row" style={{ minHeight: 48 }}>
                  <span className="r-date">{formatDate(h.date, { short: true })}</span>
                  <div className="r-main">
                    <b>{h.kind === "pride" && "🏳️‍🌈 "}{h.name}{h.tentative ? "*" : ""}</b>
                    <small>{h.kind === "regular" ? "Regular holiday" : h.kind === "special" ? "Special non-working day" : "Pride date"}</small>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {holidays.some((h) => h.tentative) && <p className="fine">* Subject to official proclamation.</p>}
        </section>
      )}
    </aside>
  );
}
