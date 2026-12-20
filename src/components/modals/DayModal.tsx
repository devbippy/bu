"use client";
import { formatDate, formatTime, formatTimeRange, parse } from "@/lib/dates";
import { holidaysFor } from "@/lib/holidays";
import { moonPhasesForMonth, PHASE_LABEL } from "@/lib/moon";
import { canSubmit, publishesDirectly } from "@/lib/permissions";
import { useApp } from "../AppProvider";
import { Modal } from "../ui/Modal";
import { MoonIcon } from "../ui/MoonIcon";

export function DayModal({ date }: { date: string }) {
  const { occurrences, setModal, colorOf, categoryOf, me, settings, store, refresh } = useApp();
  const { y, m } = parse(date);
  const list = occurrences(date, date);
  const hol = holidaysFor(y, { ph: settings.show_ph_holidays, pride: settings.show_pride_dates }).filter((h) => h.date === date);
  const moon = settings.show_moon_phases ? moonPhasesForMonth(y, m, settings.timezone).find((x) => x.date === date) : undefined;
  return (
    <Modal onClose={() => setModal(null)} label={formatDate(date, { weekday: true, year: true })}>
      <div className="day">
        <div className="day-head">
          <b className={new Date(`${date}T00:00:00Z`).getUTCDay() === 0 || hol.some((h) => h.kind === "regular" || h.kind === "special") ? "red" : ""}>{Number(date.slice(8))}</b>
          <div>
            <h2>{formatDate(date, { weekday: true, year: true })}</h2>
            {hol.map((h) => <div key={h.name} className={`hol hol-${h.kind}`}>{h.name}{h.kind === "regular" ? " · Regular holiday" : h.kind === "special" ? " · Special non-working day" : ""}</div>)}
            {moon && <div className="muted small row gap-s"><MoonIcon phase={moon.phase} size={16} /> {PHASE_LABEL[moon.phase]} at {formatTime(moon.time)}</div>}
          </div>
        </div>
        {list.length === 0 ? <p className="empty">No events yet on this day.</p> : (
          <ul className="day-list">
            {list.map((o) => (
              <li key={o.key}>
                <button onClick={() => setModal({ kind: "event", occurrence: o })} style={{ ["--c" as string]: colorOf(o.event) }}>
                  <span className="bar" />
                  <span className="day-emoji">{categoryOf(o.event)?.emoji ?? "📅"}</span>
                  <span><b>{o.event.status === "pending" && "⏳ "}{o.event.title}</b><small>{formatTimeRange(o.event.start_time, o.event.end_time)}{o.event.location_value ? ` · ${o.event.location_value}` : ""}</small></span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="day-foot">
          {canSubmit(me, settings) ? (
            <>
              <button className="btn" onClick={() => setModal({ kind: "form", date })}>+ Add an event on this day</button>
              {!publishesDirectly(me, settings) && <span className="muted small">Your event will be reviewed by a mod before it appears.</span>}
            </>
          ) : me ? (
            <span className="muted small">Ask a mod for Contributor access to add events.</span>
          ) : (
            <button className="btn btn-discord" onClick={async () => { await store.signIn(); await refresh(); }}>Log in with Discord to add events</button>
          )}
        </div>
      </div>
    </Modal>
  );
}
