"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useMemo } from "react";
import { landscapeArt, type LandscapeVariant } from "@/lib/art";
import { formatDate, formatTime, monthGrid, monthKey, MONTHS, parseMonthKey, shiftMonthKey, WEEKDAYS, ymd, daysInMonth } from "@/lib/dates";
import { holidaysFor, isRedHoliday, type Holiday } from "@/lib/holidays";
import { moonPhasesForMonth, PHASE_LABEL, type MoonEvent } from "@/lib/moon";
import { canSubmit, isAdmin } from "@/lib/permissions";
import { THEMES, themeFor } from "@/lib/themes";
import type { Occurrence, ThemeName } from "@/lib/types";
import { useApp } from "../AppProvider";
import { MoonIcon } from "../ui/MoonIcon";

export function EventChip({ o, compact }: { o: Occurrence; compact?: boolean }) {
  const { colorOf, setModal, categoryOf } = useApp();
  const color = colorOf(o.event);
  const pending = o.event.status === "pending";
  const cont = o.date !== o.event.start_date && o.date < o.endDate;
  return (
    <button
      className={`chip ${pending ? "chip-pending" : ""}`}
      style={{ ["--c" as string]: color }}
      title={`${o.event.title}${o.event.start_time ? ` · ${formatTime(o.event.start_time)}` : ""}${pending ? " (pending review)" : ""}`}
      onClick={(e) => { e.stopPropagation(); setModal({ kind: "event", occurrence: o }); }}
    >
      {!compact && o.event.start_time && !cont && <span className="chip-time">{formatTime(o.event.start_time).replace(" ", "").toLowerCase()}</span>}
      <span className="chip-emoji">{categoryOf(o.event)?.emoji ?? "•"}</span>
      <span className="chip-title">{pending && "⏳ "}{o.event.title}</span>
    </button>
  );
}

export function MiniMonth({ mk, onPick, title }: { mk: string; onPick?: (mk: string) => void; title?: string }) {
  const { y, m } = parseMonthKey(mk);
  const { settings } = useApp();
  const reds = useMemo(() => new Set(holidaysFor(y, { ph: settings.show_ph_holidays, pride: false }).filter(isRedHoliday).map((h) => h.date)), [y, settings.show_ph_holidays]);
  return (
    <button className="mini" onClick={() => onPick?.(mk)} title={`Go to ${MONTHS[m - 1]} ${y}`}>
      <div className="mini-title">{title ?? `${MONTHS[m - 1]} ${y}`}</div>
      <table>
        <thead><tr>{WEEKDAYS.map((w, i) => <th key={w} className={i === 0 ? "red" : ""}>{w.toUpperCase()}</th>)}</tr></thead>
        <tbody>
          {monthGrid(y, m).map((wk, i) => (
            <tr key={i}>{wk.map((d, j) => <td key={j} className={d && (j === 0 || reds.has(d)) ? "red" : ""}>{d ? Number(d.slice(8)) : ""}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </button>
  );
}

/** Default poster art per theme, so every month looks dressed even without an uploaded image. */
function defaultArt(theme: ThemeName, m: number): LandscapeVariant {
  switch (theme) {
    case "christmas": return "snow";
    case "halloween": return "night";
    case "valentines": return "rose";
    case "pride": return "rainbow";
    case "sapphic": return "sunset";
    default: return m === 12 || m === 1 ? "snow" : "day";
  }
}

/** A string of decorations hanging across the top of the image, like a party garland. */
function Garland({ items }: { items: string[] }) {
  const n = 9;
  const path = Array.from({ length: n }, (_, i) => `Q${i * 100 + 50} 34 ${(i + 1) * 100} 0`).join(" ");
  return (
    <div className="garland" aria-hidden>
      <svg viewBox={`0 0 ${n * 100} 40`} preserveAspectRatio="none"><path d={`M0 0 ${path}`} /></svg>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} style={{ left: `${((i + 0.5) / n) * 100}%`, animationDelay: `${(i % 3) * -0.7}s` }}>{items[i % items.length]}</span>
      ))}
    </div>
  );
}

function MoonCard({ m }: { m: MoonEvent }) {
  return (
    <div className="mooncard">
      <div className="mooncard-text">
        <b>{PHASE_LABEL[m.phase]}</b>
        <span>{formatDate(m.date, { short: true }).toUpperCase()}</span>
        <small>{formatTime(m.time)}</small>
      </div>
      <MoonIcon phase={m.phase} size={40} />
    </div>
  );
}

export function Poster({ mk, onMonth }: { mk: string; onMonth: (mk: string) => void }) {
  const { settings, monthSettings, occurrences, setModal, today, me, colorOf } = useApp();
  const { y, m } = parseMonthKey(mk);
  const ms = monthSettings.find((x) => x.month_key === mk);
  const themeName = themeFor(m, settings, ms);
  const theme = THEMES[themeName];
  const weeks = monthGrid(y, m);
  const from = ymd(y, m, 1), to = ymd(y, m, daysInMonth(y, m));
  const occ = occurrences(from, to);
  const byDay = useMemo(() => {
    const map = new Map<string, Occurrence[]>();
    for (const o of occ) {
      // multi-day events appear on every day they cover
      for (let d = o.date < from ? from : o.date; d <= o.endDate && d <= to; d = nextDay(d)) {
        if (!map.has(d)) map.set(d, []);
        map.get(d)!.push(o);
      }
    }
    return map;
  }, [occ, from, to]);
  const yearHolidays = useMemo(() => holidaysFor(y, { ph: settings.show_ph_holidays, pride: settings.show_pride_dates }), [y, settings.show_ph_holidays, settings.show_pride_dates]);
  const holidayMap = useMemo(() => {
    const map = new Map<string, Holiday[]>();
    yearHolidays.forEach((h) => map.set(h.date, [...(map.get(h.date) ?? []), h]));
    return map;
  }, [yearHolidays]);
  const moons = settings.show_moon_phases ? moonPhasesForMonth(y, m, settings.timezone) : [];
  // Moon phases fill the empty cells, like the printed calendars.
  const emptyCount = weeks.flat().filter((d) => !d).length;
  const moonsInCells = moons.length <= emptyCount ? moons : [];
  const moonByDay = new Map(moons.map((x) => [x.date, x]));
  let moonIdx = 0;
  const leadEmpty = weeks[0].filter((d) => !d).length;
  const trailEmpty = emptyCount - leadEmpty;
  // put phases at the end if they fit there, otherwise start at the front
  const moonStart = moonsInCells.length && trailEmpty >= moonsInCells.length ? leadEmpty + (trailEmpty - moonsInCells.length) : 0;
  let emptySeen = 0;

  const monthHolidays = yearHolidays.filter((h) => h.date.startsWith(mk));
  const image = ms?.image_url || landscapeArt(defaultArt(themeName, m));
  const caption = ms?.caption || (ms?.image_url ? "" : `${MONTHS[m - 1]} ${y} at ${settings.title}`);

  return (
    <article className={`poster theme-${themeName}`}>
      <div className="poster-frame">
        <div className="feature">
          <img src={image} alt={ms?.caption ?? `${MONTHS[m - 1]} featured image`} />
          {theme.decorations.length > 0 && <Garland items={theme.decorations} />}
          {(caption || ms?.credit) && (
            <div className="feature-caption">
              {caption && <b>{caption}</b>}
              {ms?.credit && <span>{ms.credit}</span>}
            </div>
          )}
          {me && (
            <Link className="feature-edit" href={`/dashboard?tab=images&month=${mk}`}>
              {isAdmin(me) ? "🖼️ Change image" : "🖼️ Suggest next month's image"}
            </Link>
          )}
        </div>

        <div className="mhead">
          <div className="mhead-year">{y}</div>
          <div className="mhead-month">
            <button aria-label="Previous month" onClick={() => onMonth(shiftMonthKey(mk, -1))}>‹</button>
            <h1>{MONTHS[m - 1].toUpperCase()}</h1>
            <button aria-label="Next month" onClick={() => onMonth(shiftMonthKey(mk, 1))}>›</button>
          </div>
          <div className="mhead-year">{y}</div>
        </div>

        <div className="grid" role="grid" aria-label={`${MONTHS[m - 1]} ${y}`}>
          {WEEKDAYS.map((w, i) => <div key={w} role="columnheader" className={`wd ${i === 0 ? "wd-sun" : ""}`}>{w.toUpperCase()}</div>)}
          {weeks.flat().map((d, i) => {
            if (!d) {
              const slot = emptySeen++;
              const moon = slot >= moonStart && moonIdx < moonsInCells.length ? moonsInCells[moonIdx++] : null;
              return <div key={`e${i}`} className="cell cell-empty">{moon && <MoonCard m={moon} />}</div>;
            }
            const day = Number(d.slice(8));
            const hs = holidayMap.get(d) ?? [];
            const red = i % 7 === 0 || hs.some(isRedHoliday);
            const list = byDay.get(d) ?? [];
            const moon = moonByDay.get(d);
            const showMoonInline = moon && !moonsInCells.includes(moon);
            return (
              <div
                key={d} role="gridcell" tabIndex={0}
                className={`cell ${d === today ? "cell-today" : ""} ${d < today ? "cell-past" : ""} ${list.length ? "has-events" : ""}`}
                onClick={() => setModal({ kind: "day", date: d })}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setModal({ kind: "day", date: d }))}
                aria-label={`${formatDate(d, { weekday: true })}, ${list.length} event${list.length === 1 ? "" : "s"}`}
              >
                <div className="cell-top">
                  <span className={`num ${red ? "num-red" : ""}`}>{day}</span>
                  {showMoonInline && <span className="cell-moon" title={`${PHASE_LABEL[moon.phase]} ${formatTime(moon.time)}`}><MoonIcon phase={moon.phase} size={16} /></span>}
                </div>
                {hs.map((h) => <div key={h.name} className={`hol hol-${h.kind}`}>{h.name}</div>)}
                <div className="cell-events">
                  {list.slice(0, 3).map((o) => <EventChip key={o.key} o={o} />)}
                  {list.length > 3 && <span className="more">+{list.length - 3} more</span>}
                </div>
                <div className="dots" aria-hidden>
                  {list.slice(0, 4).map((o) => <i key={o.key} style={{ background: colorOf(o.event) }} className="dot" />)}
                </div>
              </div>
            );
          })}
        </div>

        {moons.length > 0 && moonsInCells.length === 0 && (
          <div className="moonstrip">{moons.map((x) => <MoonCard key={x.date + x.phase} m={x} />)}</div>
        )}

        <footer className="pfoot">
          <MiniMonth mk={shiftMonthKey(mk, -1)} onPick={onMonth} />
          <div className="pfoot-hol">
            <h3>● {settings.show_ph_holidays ? "Philippine Holidays" : "Special Dates"} {y} ●</h3>
            <ul>
              {yearHolidays.filter((h) => h.kind !== "pride" && h.kind !== "observance").map((h) => (
                <li key={h.date + h.name} className={h.date.startsWith(mk) ? "this-month" : ""}>
                  <span className="hd">{formatDate(h.date, { short: true }).toUpperCase()}</span>
                  <span>{h.name}{h.tentative ? "*" : ""}</span>
                </li>
              ))}
            </ul>
            {monthHolidays.some((h) => h.kind === "pride") && (
              <p className="pride-note">🏳️‍🌈 {monthHolidays.filter((h) => h.kind === "pride").map((h) => `${h.name} (${formatDate(h.date, { short: true })})`).join(" · ")}</p>
            )}
            {yearHolidays.some((h) => h.tentative) && <p className="fine">* Date subject to official proclamation.</p>}
          </div>
          <MiniMonth mk={shiftMonthKey(mk, 1)} onPick={onMonth} />
        </footer>
      </div>
      {!canSubmit(me, settings) && !me && <p className="poster-hint">Log in with Discord to RSVP and add events.</p>}
    </article>
  );
}

function nextDay(d: string): string {
  const dt = new Date(`${d}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + 1);
  return dt.toISOString().slice(0, 10);
}

export { monthKey };
