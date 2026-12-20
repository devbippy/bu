"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { addDays, formatDate, parseMonthKey } from "@/lib/dates";
import { canSubmit, publishesDirectly } from "@/lib/permissions";
import { themeFor, themeVars } from "@/lib/themes";
import { useApp } from "../AppProvider";
import { Chips } from "./bits";
import { Sidebar } from "./Sidebar";
import { BirthdaysView, MemoriesView, MonthView, UpcomingView, WeekView } from "./Views";

type View = "upcoming" | "month" | "week" | "birthdays" | "memories";
const VIEWS: { id: View; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "month", label: "Month" },
  { id: "week", label: "Week" },
  { id: "birthdays", label: "Birthdays" },
  { id: "memories", label: "Memories" },
];

export function CalendarPage() {
  const params = useSearchParams();
  const { today, settings, monthSettings, filters, setFilters, me, setModal, ready, events, toast } = useApp();
  const fallback: View = settings.default_view === "month" ? "month" : "upcoming";
  const [chosen, setView] = useState<View | null>((params.get("view") as View) || (params.get("m") ? "month" : null));
  const view = chosen ?? fallback;
  const [mk, setMk] = useState<string>(params.get("m") || today.slice(0, 7));
  const [anchor, setAnchor] = useState<string>(params.get("d") || today);
  const deepLinked = useRef(false);

  // keep the URL shareable
  useEffect(() => {
    if (params.get("event") && !deepLinked.current) return;
    const p = new URLSearchParams();
    if (view !== fallback) p.set("view", view);
    if (view === "month" && mk !== today.slice(0, 7)) p.set("m", mk);
    if (view === "week" && anchor !== today) p.set("d", anchor);
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `/?${qs}` : "/");
  }, [view, mk, anchor, today, fallback, params]);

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

  // in month view, that month's seasonal accent
  const { m } = parseMonthKey(mk);
  const monthVars = view === "month" ? themeVars(themeFor(m, settings, monthSettings.find((x) => x.month_key === mk)), settings) : undefined;

  return (
    <main className={`page ${monthVars ? "retheme" : ""}`} style={monthVars as React.CSSProperties}>
      <div className="cal">
        <div className="maincol">
          <div className="hero">
            <h1 className="x">{settings.hero_heading || "This week at BU"}</h1>
          </div>
          {settings.announcement && <p className="announce">{settings.announcement}</p>}

          <div className="viewtabs" role="tablist" aria-label="Calendar view">
            {VIEWS.map((v) => (
              <button key={v.id} role="tab" aria-selected={view === v.id} className={view === v.id ? "on" : ""} onClick={() => setView(v.id)}>{v.label}</button>
            ))}
          </div>

          {filters.search && <p className="searchnote">Showing events matching “{filters.search}”. <button className="linkish" onClick={() => setFilters({ search: "" })}>Clear</button></p>}
          {(view === "upcoming" || view === "month" || view === "week") && <Chips />}

          {!ready && view !== "upcoming" ? <div className="skel" style={{ height: 480 }} aria-busy="true" /> : (
            <>
              {view === "upcoming" && <UpcomingView />}
              {view === "month" && <MonthView mk={mk} onMonth={setMk} />}
              {view === "week" && <WeekView anchor={anchor} onAnchor={setAnchor} />}
              {view === "birthdays" && <BirthdaysView />}
              {view === "memories" && <MemoriesView />}
            </>
          )}
        </div>
        <Sidebar mk={mk} onMonth={setMk} />
      </div>

      {canSubmit(me, settings) && (
        <button className="fab btn btn-acc" onClick={() => setModal({ kind: "form", date: view === "month" && mk !== today.slice(0, 7) ? `${mk}-01` : today })}>
          {publishesDirectly(me, settings) ? "+ Add event" : "Suggest an event"}
        </button>
      )}

      <footer className="sitefoot">
        <span>{settings.title} · {settings.subtitle}</span>
        <span>Times in {settings.timezone.replace("_", " ")}</span>
        <span>Today is {formatDate(today, { weekday: true, year: true })}</span>
      </footer>
    </main>
  );
}
