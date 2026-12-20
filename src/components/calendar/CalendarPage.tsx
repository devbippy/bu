"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { addDays, formatDate, MONTHS, parseMonthKey, shiftMonthKey } from "@/lib/dates";
import { canSubmit } from "@/lib/permissions";
import { themeFor, themeVars } from "@/lib/themes";
import { useApp } from "../AppProvider";
import { Poster } from "./Poster";
import { Sidebar } from "./Sidebar";
import { AgendaView, BirthdaysView, MemoriesView, WeekView } from "./Views";

type View = "month" | "week" | "upcoming" | "birthdays" | "memories";
const VIEWS: { id: View; label: string }[] = [
  { id: "month", label: "Month" },
  { id: "week", label: "Week" },
  { id: "upcoming", label: "Upcoming" },
  { id: "birthdays", label: "Birthdays" },
  { id: "memories", label: "Memories" },
];

export function CalendarPage() {
  const params = useSearchParams();
  const { today, settings, monthSettings, filters, setFilters, me, setModal, ready, events, toast } = useApp();
  const [view, setView] = useState<View>((params.get("view") as View) || "month");
  const [mk, setMk] = useState<string>(params.get("m") || today.slice(0, 7));
  const [anchor, setAnchor] = useState<string>(params.get("d") || today);
  const deepLinked = useRef(false);

  // keep the URL shareable
  useEffect(() => {
    const p = new URLSearchParams();
    if (view !== "month") p.set("view", view);
    if (view === "month" && mk !== today.slice(0, 7)) p.set("m", mk);
    if (view === "week" && anchor !== today) p.set("d", anchor);
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `/?${qs}` : "/");
  }, [view, mk, anchor, today]);

  // open ?event=<id>&d=<date> links (e.g. from Discord announcements)
  useEffect(() => {
    if (!ready || deepLinked.current) return;
    const id = params.get("event");
    if (!id) return;
    deepLinked.current = true;
    const e = events.find((x) => x.id === id);
    if (!e) { toast("That event isn't available. It may be private or deleted.", "error"); return; }
    const d = params.get("d") || e.start_date;
    const span = e.end_date ? Math.max(0, (Date.parse(e.end_date) - Date.parse(e.start_date)) / 86400000) : 0;
    setMk(d.slice(0, 7));
    setModal({ kind: "event", occurrence: { key: `${e.id}:${d}`, event: e, date: d, endDate: addDays(d, span) } });
  }, [ready, events, params, setModal, toast]);

  const { m } = parseMonthKey(mk);
  const theme = themeFor(m, settings, monthSettings.find((x) => x.month_key === mk));

  return (
    <main className="page" style={themeVars(view === "month" ? theme : settings.theme, settings) as React.CSSProperties}>
      <div className="toolbar">
        <div className="seg" role="tablist" aria-label="Calendar view">
          {VIEWS.map((v) => (
            <button key={v.id} role="tab" aria-selected={view === v.id} className={view === v.id ? "on" : ""} onClick={() => setView(v.id)}>{v.label}</button>
          ))}
        </div>
        {view === "month" && (
          <div className="monthnav">
            <button className="btn btn-light btn-small" onClick={() => setMk(shiftMonthKey(mk, -1))} aria-label="Previous month">‹</button>
            <select aria-label="Month" value={mk} onChange={(e) => setMk(e.target.value)}>
              {Array.from({ length: 37 }, (_, i) => shiftMonthKey(today.slice(0, 7), i - 12)).map((k) => (
                <option key={k} value={k}>{MONTHS[parseMonthKey(k).m - 1]} {parseMonthKey(k).y}</option>
              ))}
              {!Array.from({ length: 37 }, (_, i) => shiftMonthKey(today.slice(0, 7), i - 12)).includes(mk) && <option value={mk}>{mk}</option>}
            </select>
            <button className="btn btn-light btn-small" onClick={() => setMk(shiftMonthKey(mk, 1))} aria-label="Next month">›</button>
            {mk !== today.slice(0, 7) && <button className="btn btn-light btn-small" onClick={() => setMk(today.slice(0, 7))}>Today</button>}
          </div>
        )}
        <span className="spacer" />
        <input
          className="search" type="search" placeholder="Search events…" value={filters.search}
          onChange={(e) => setFilters({ search: e.target.value })} aria-label="Search events"
        />
        {canSubmit(me, settings) && (
          <button className="btn" onClick={() => setModal({ kind: "form", date: view === "month" && mk !== today.slice(0, 7) ? `${mk}-01` : today })}>
            + Add event
          </button>
        )}
      </div>
      {filters.search && <p className="searchnote">Showing events matching “{filters.search}”. <button className="linkish" onClick={() => setFilters({ search: "" })}>Clear</button></p>}

      <div className="layout">
        <div className="main-col">
          {!ready ? <div className="loading">Loading the calendar…</div> : (
            <>
              {view === "month" && <Poster mk={mk} onMonth={setMk} />}
              {view === "week" && <WeekView anchor={anchor} onAnchor={setAnchor} />}
              {view === "upcoming" && <AgendaView />}
              {view === "birthdays" && <BirthdaysView />}
              {view === "memories" && <MemoriesView />}
            </>
          )}
        </div>
        <Sidebar />
      </div>
      <footer className="sitefoot">
        {settings.title} · {settings.subtitle} · Times shown in {settings.timezone.replace("_", " ")} · Today is {formatDate(today, { weekday: true, year: true })}
      </footer>
    </main>
  );
}
