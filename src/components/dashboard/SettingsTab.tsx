"use client";
import { useEffect, useState, type ReactNode } from "react";
import { parse } from "@/lib/dates";
import { accentFor, BRAND_PRESETS, EVENT_PALETTE, onColor, THEMES, themeFor, themeVars } from "@/lib/themes";
import { DEFAULT_SETTINGS, type ColorMode, type Settings, type ThemeName } from "@/lib/types";
import { useApp } from "../AppProvider";
import { MODE_ICON } from "../Header";
import { ImageField } from "../ui/ImageField";
import { useDialog } from "../ui/Dialog";

const TIMEZONES = ["Asia/Manila", "Asia/Singapore", "Asia/Tokyo", "America/Los_Angeles", "America/New_York", "Europe/London", "Australia/Sydney"];

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="cz-row">
      <div className="label">{label}{hint && <div className="fine" style={{ textTransform: "none", letterSpacing: 0, fontWeight: 500 }}>{hint}</div>}</div>
      <div>{children}</div>
    </div>
  );
}

function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { v: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.v)} role="radio" aria-checked={value === o.v} className={value === o.v ? "on" : ""} onClick={() => onChange(o.v)}>{o.label}</button>
      ))}
    </div>
  );
}

export function SettingsTab() {
  const { settings, store, run, today, monthSettings, categories } = useApp();
  const dialog = useDialog();
  const [s, setS] = useState<Settings>(settings);
  const [pv, setPv] = useState<"light" | "dark">("dark");
  useEffect(() => setS(settings), [settings]);
  const set = (p: Partial<Settings>) => setS((x) => ({ ...x, ...p }));
  const dirty = JSON.stringify(s) !== JSON.stringify(settings);
  const Switch = ({ k, label, hint }: { k: keyof Settings; label: string; hint?: string }) => (
    <label className="switch">
      <input type="checkbox" checked={!!s[k]} onChange={(e) => set({ [k]: e.target.checked } as Partial<Settings>)} />
      <span><b>{label}</b>{hint && <small>{hint}</small>}</span>
    </label>
  );

  const mk = today.slice(0, 7);
  const season = themeFor(parse(today).m, s, monthSettings.find((x) => x.month_key === mk));
  const pvVars = themeVars(season, s);
  const custom = !BRAND_PRESETS.some((p) => p.color.toLowerCase() === s.brand_color.toLowerCase());

  return (
    <>
      <h1>Customize</h1>
      <p className="dash-sub">How the calendar looks and behaves for everyone. Changes show in the preview right away, and go live when you save.</p>

      <div className="cz-save">
        <span className={`note ${dirty ? "dirty" : ""}`}>{dirty ? "● Unsaved changes" : "All changes saved"}</span>
        <button className="btn btn-line btn-small" disabled={!dirty} onClick={() => setS(settings)}>Discard</button>
        <button className="btn btn-acc btn-small" disabled={!dirty} onClick={() => run(() => store.saveSettings(s), "Saved! Everyone sees the new look now.")}>Save changes</button>
      </div>

      <div className="cz">
        <div className="cz-opts">
          <section className="section">
            <h2>Look & feel</h2>
            <p className="fine">Colours, light or dark, and how bold the event colours are.</p>
            <Row label="Brand colour" hint="Buttons, today, links.">
              <div className="swatches">
                {BRAND_PRESETS.map((p) => (
                  <button key={p.color} className={`swatch ${s.brand_color.toLowerCase() === p.color ? "on" : ""}`} title={p.name} aria-label={p.name}
                    style={{ ["--sw" as string]: p.color, ["--on" as string]: onColor(p.color) }} onClick={() => set({ brand_color: p.color })}>
                    {s.brand_color.toLowerCase() === p.color && "✓"}
                  </button>
                ))}
                <label className="row gap-s small" title="Pick any colour">
                  <input type="color" value={s.brand_color} onChange={(e) => set({ brand_color: e.target.value })} aria-label="Custom brand colour" />
                  {custom ? <b>{s.brand_color}</b> : "Custom"}
                </label>
              </div>
            </Row>
            <Row label="Visitors see" hint="Until they pick Light or Dark themselves.">
              <Seg<ColorMode> label="Default appearance" value={s.default_mode} onChange={(v) => set({ default_mode: v })}
                options={[{ v: "system", label: <>{MODE_ICON.system} Their device</> }, { v: "light", label: <>{MODE_ICON.light} Light</> }, { v: "dark", label: <>{MODE_ICON.dark} Dark</> }]} />
            </Row>
            <Row label="Event colours" hint="How strongly categories tint cards and days.">
              <Seg label="Colour strength" value={s.tint_strength} onChange={(v) => set({ tint_strength: v })}
                options={[{ v: "soft", label: "Soft" }, { v: "medium", label: "Medium" }, { v: "bold", label: "Bold" }]} />
            </Row>
            <Row label="Playful tilt">
              <Switch k="tilt_cards" label="Tilt the featured tickets a little" hint="Turn off for a straighter, calmer look." />
            </Row>
            <Row label="Seasonal accents" hint="Only the accent colour changes. Backgrounds stay calm.">
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <Switch k="auto_seasonal_themes" label="Change the accent for the season" hint="Valentine's in Feb, Pride in June, Undas in Oct, Paskong Pinoy in Dec. Override any month under Featured images." />
                <div className="theme-pick" aria-label="Base accent">
                  {(Object.entries(THEMES) as [ThemeName, (typeof THEMES)[ThemeName]][]).map(([k, t]) => (
                    <button key={k} className={s.theme === k ? "on" : ""} onClick={() => set({ theme: k })} aria-pressed={s.theme === k}>
                      <div className="tp-sw" style={{ background: accentFor(k, s) }} />
                      <span>{t.mark} {t.label}</span>
                    </button>
                  ))}
                </div>
                <span className="fine">The base accent is used outside the seasonal months. “Brand colour” uses your colour above.</span>
              </div>
            </Row>
          </section>

          <section className="section">
            <h2>Words & logo</h2>
            <p className="fine">What the site calls itself and what it says on the home page.</p>
            <Row label="Community name"><input value={s.title} onChange={(e) => set({ title: e.target.value })} /></Row>
            <Row label="Wordmark" hint="Short name in the top bar."><input value={s.short_name} maxLength={24} onChange={(e) => set({ short_name: e.target.value })} placeholder={s.title} /></Row>
            <Row label="Tagline"><input value={s.subtitle} onChange={(e) => set({ subtitle: e.target.value })} /></Row>
            <Row label="Home heading"><input value={s.hero_heading} maxLength={40} onChange={(e) => set({ hero_heading: e.target.value })} placeholder="This week at BU" /></Row>
            <Row label="Announcement" hint="A line under the heading. Leave empty to hide.">
              <textarea style={{ minHeight: 70 }} maxLength={220} value={s.announcement} onChange={(e) => set({ announcement: e.target.value })} placeholder="e.g. Christmas party is on the 23rd, wear something red! 🎄" />
            </Row>
            <Row label="Logo" hint="Square image, shown next to the wordmark.">
              <div style={{ maxWidth: 220 }}><ImageField label="" value={s.logo_url} folder="branding" aspect="1 / 1" onChange={(v) => set({ logo_url: v })} /></div>
            </Row>
            <Row label="Tab icon" hint="The little picture on the browser tab. Square PNG works best. Empty = uses the logo, or the BU icon.">
              <div className="row gap wrap">
                <div style={{ width: 120 }}><ImageField label="" value={s.favicon_url} folder="branding" aspect="1 / 1" onChange={(v) => set({ favicon_url: v })} /></div>
                <div className="tabpv" aria-hidden>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.favicon_url || s.logo_url || "/icon.svg"} alt="" width={16} height={16} />
                  <span>{s.title}</span>
                </div>
              </div>
            </Row>
          </section>

          <section className="section">
            <h2>Home page</h2>
            <p className="fine">What people land on.</p>
            <Row label="Opens on">
              <Seg label="Default view" value={s.default_view} onChange={(v) => set({ default_view: v })} options={[{ v: "upcoming", label: "Upcoming list" }, { v: "month", label: "Month grid" }]} />
            </Row>
            <Row label="Featured tickets" hint="Big cards for the next events at the top.">
              <Seg label="Featured tickets" value={s.featured_count} onChange={(v) => set({ featured_count: v })} options={[0, 1, 2, 3, 4].map((n) => ({ v: n, label: n === 0 ? "Off" : String(n) }))} />
            </Row>
          </section>

          <section className="section">
            <h2>On the calendar</h2>
            <p className="fine">Extra dates and the timezone for event times.</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Switch k="show_ph_holidays" label="Philippine holidays" hint="Regular holidays and special non-working days." />
              <Switch k="show_pride_dates" label="Pride & LGBTQ+ dates" hint="Lesbian Visibility Day, Bi Visibility Day, International Lesbian Day and more." />
              <Switch k="show_moon_phases" label="Moon phases" />
              <label className="field" style={{ maxWidth: 300, marginTop: 4 }}><span className="label">Timezone for event times</span>
                <select value={s.timezone} onChange={(e) => set({ timezone: e.target.value })}>
                  {TIMEZONES.map((t) => <option key={t} value={t}>{t.replace("_", " ")}</option>)}
                </select>
              </label>
            </div>
          </section>

          <section className="section">
            <h2>Who can post</h2>
            <p className="fine">Mods and admins can always add and approve events.</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Switch k="allow_member_submissions" label="Members can suggest events" hint="Their events wait in the review queue until a mod approves them." />
              <Switch k="contributors_auto_publish" label="Contributors publish without review" hint="Turn off to send contributor events to the review queue too." />
            </div>
          </section>

          <section className="section">
            <h2>Event type colours</h2>
            <p className="fine">Set each type&apos;s colour under Event types, or give them all the new palette in one go.</p>
            <div className="row gap-s wrap">
              <div className="swatches" aria-hidden>{EVENT_PALETTE.slice(0, 8).map((c) => <span key={c} className="swatch" style={{ ["--sw" as string]: c, width: 26, height: 26, cursor: "default" }} />)}</div>
              <button className="btn btn-line btn-small" onClick={async () => {
                if (!(await dialog({ title: "Use the new palette?", message: `Gives your ${categories.length} event types fresh colours from the palette, in their current order. You can still change any of them after.`, confirm: "Apply palette" }))) return;
                await run(async () => {
                  for (const [i, c] of categories.entries()) {
                    const color = /birthday/i.test(c.name) ? "#b45cff" : EVENT_PALETTE[i % EVENT_PALETTE.length];
                    await store.saveCategory({ ...c, color });
                  }
                }, "Event types recoloured.");
              }}>Apply to all event types</button>
              <button className="linkish" onClick={() => set({ brand_color: DEFAULT_SETTINGS.brand_color, tint_strength: DEFAULT_SETTINGS.tint_strength, tilt_cards: true, theme: "classic", default_mode: "system" })}>Reset look to default</button>
            </div>
          </section>
        </div>

        <aside className="cz-preview" aria-label="Live preview">
          <div className="pv-modes">
            <span className="label" style={{ marginRight: "auto", alignSelf: "center" }}>Live preview</span>
            <Seg label="Preview mode" value={pv} onChange={setPv} options={[{ v: "light", label: "Light" }, { v: "dark", label: "Dark" }]} />
          </div>
          <div className={`pv force-${pv}`} style={pvVars as React.CSSProperties} data-flat={s.tilt_cards ? undefined : ""}>
            <div className="pv-bar">
              <b className="x">{s.short_name || s.title}</b>
              <span className="btn btn-acc btn-small" style={{ pointerEvents: "none" }}>+ Add event</span>
            </div>
            <div className="pv-body">
              <h3 className="x">{s.hero_heading || "This week at BU"}</h3>
              {s.announcement && <p className="small muted" style={{ margin: "-6px 0 0" }}>{s.announcement}</p>}
              {s.featured_count > 0 && (
                <div className="ticket tint" style={{ ["--c" as string]: categories[0]?.color ?? "#4361ff", rotate: s.tilt_cards ? "-1.5deg" : "none" }}>
                  <div className="t-cat"><i className="sq" />{categories[0]?.name ?? "Game night"}</div>
                  <span className="t-title x">Christmas party</span>
                  <div className="t-cut" />
                  <div className="t-foot"><span className="going">12 going</span><span className="btn btn-small" style={{ pointerEvents: "none" }}>✓ Going</span></div>
                </div>
              )}
              <div className="pv-tiles">
                {categories.slice(0, 4).map((c, i) => (
                  <span key={c.id} className="mt has" style={{ ["--c" as string]: c.color }}>{20 + i}</span>
                ))}
                <span className="mt today">24</span>
                <span className="mt red">25</span>
              </div>
              <div className="row gap-s">
                <span className="tag tag-ink">Community</span>
                <span className="tag tag-line">In 2 days</span>
                <a className="small" href="#" onClick={(e) => e.preventDefault()}>A link</a>
              </div>
            </div>
          </div>
          {season !== s.theme && <p className="fine" style={{ marginTop: 10 }}>This month uses the <b>{THEMES[season].label}</b> accent. The preview shows today&apos;s look.</p>}
        </aside>
      </div>
    </>
  );
}
