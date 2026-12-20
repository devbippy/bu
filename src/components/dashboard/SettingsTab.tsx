"use client";
import { useEffect, useState } from "react";
import { THEMES } from "@/lib/themes";
import { DEFAULT_SETTINGS, type Settings, type ThemeName } from "@/lib/types";
import { useApp } from "../AppProvider";
import { ImageField } from "../ui/ImageField";

const TIMEZONES = ["Asia/Manila", "Asia/Singapore", "Asia/Tokyo", "America/Los_Angeles", "America/New_York", "Europe/London", "Australia/Sydney"];

export function SettingsTab() {
  const { settings, store, run } = useApp();
  const [s, setS] = useState<Settings>(settings);
  useEffect(() => setS(settings), [settings]);
  const set = (p: Partial<Settings>) => setS((x) => ({ ...x, ...p }));
  const dirty = JSON.stringify(s) !== JSON.stringify(settings);
  const Toggle = ({ k, label, hint }: { k: keyof Settings; label: string; hint?: string }) => (
    <label className="check" style={{ alignItems: "flex-start" }}>
      <input type="checkbox" checked={!!s[k]} onChange={(e) => set({ [k]: e.target.checked } as Partial<Settings>)} />
      <span>{label}{hint && <><br /><span className="fine">{hint}</span></>}</span>
    </label>
  );

  return (
    <>
      <div className="row gap wrap">
        <h1 style={{ flex: 1 }}>Calendar settings</h1>
        <button className="btn btn-light" disabled={!dirty} onClick={() => setS(settings)}>Discard</button>
        <button className="btn" disabled={!dirty} onClick={() => run(() => store.saveSettings(s), "Settings saved!")}>Save changes</button>
      </div>
      <p className="dash-sub">Make the calendar yours: name, logo, colors, themes and who can post.</p>

      <div className="section">
        <h2>Branding</h2>
        <div className="grid2">
          <div>
            <label className="field"><span className="label">Calendar title</span><input value={s.title} onChange={(e) => set({ title: e.target.value })} /></label>
            <label className="field"><span className="label">Subtitle</span><input value={s.subtitle} onChange={(e) => set({ subtitle: e.target.value })} /></label>
          </div>
          <ImageField label="Server logo (square)" value={s.logo_url} folder="branding" aspect="1 / 1" onChange={(v) => set({ logo_url: v })} />
        </div>
      </div>

      <div className="section">
        <h2>Colors & theme</h2>
        <div className="swatch-row" style={{ marginBottom: 14 }}>
          <label><input type="color" value={s.primary_color} onChange={(e) => set({ primary_color: e.target.value })} /> Primary (blue)</label>
          <label><input type="color" value={s.accent_color} onChange={(e) => set({ accent_color: e.target.value })} /> Accent (red: Sundays & holidays)</label>
          <label><input type="color" value={s.background_color} onChange={(e) => set({ background_color: e.target.value })} /> Page background</label>
          <button className="linkish" onClick={() => set({ primary_color: DEFAULT_SETTINGS.primary_color, accent_color: DEFAULT_SETTINGS.accent_color, background_color: DEFAULT_SETTINGS.background_color })}>Reset to classic</button>
        </div>
        <span className="label">Default theme</span>
        <div className="theme-pick" style={{ margin: "6px 0 12px" }}>
          {(Object.entries(THEMES) as [ThemeName, (typeof THEMES)[ThemeName]][]).map(([k, t]) => (
            <button key={k} className={s.theme === k ? "on" : ""} onClick={() => set({ theme: k })}>
              <div className="tp-sw" style={{ background: t.frame ?? `linear-gradient(90deg, ${s.primary_color} 70%, ${s.accent_color} 70%)` }} />
              <span>{t.decorations[0] ?? "📅"} {t.label}</span>
            </button>
          ))}
        </div>
        <Toggle k="auto_seasonal_themes" label="Seasonal themes" hint="Valentine's in February, Pride in June, Halloween in October, Christmas in December. You can still override any month under Featured images." />
      </div>

      <div className="section">
        <h2>What shows on the calendar</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <Toggle k="show_ph_holidays" label="Philippine holidays" hint="Regular holidays and special non-working days, in red like the printed calendars." />
          <Toggle k="show_pride_dates" label="Pride & LGBTQ+ awareness dates" hint="Lesbian Visibility Day, Bi Visibility Day, International Lesbian Day, and more." />
          <Toggle k="show_moon_phases" label="Moon phases" />
          <label className="field" style={{ maxWidth: 300 }}><span className="label">Timezone for event times</span>
            <select value={s.timezone} onChange={(e) => set({ timezone: e.target.value })}>
              {TIMEZONES.map((t) => <option key={t} value={t}>{t.replace("_", " ")}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="section">
        <h2>Who can post</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <Toggle k="allow_member_submissions" label="Members can suggest events" hint="Their events go to the review queue and appear once a mod approves them." />
          <Toggle k="contributors_auto_publish" label="Contributors publish without review" hint="Turn off to send contributor events to the review queue too." />
        </div>
      </div>
    </>
  );
}
