"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { formatDate, parse, WEEKDAYS, weekday } from "@/lib/dates";
import { isAdmin, publishesDirectly } from "@/lib/permissions";
import { describeRecurrence } from "@/lib/recurrence";
import { safeHref } from "@/lib/url";
import type { Attachment, CalEvent, EventInput, Freq, LocationType, Recurrence } from "@/lib/types";
import { useApp } from "../AppProvider";
import { ImageField } from "../ui/ImageField";
import { MarkdownEditor } from "../ui/MarkdownEditor";
import { Modal } from "../ui/Modal";

const REMINDER_PRESETS = [
  [10, "10 min"], [30, "30 min"], [60, "1 hour"], [180, "3 hours"], [1440, "1 day"], [10080, "1 week"],
] as const;

const LOCATIONS: { v: LocationType; label: string; ph: string }[] = [
  { v: "none", label: "No location", ph: "" },
  { v: "voice", label: "🔊 Voice channel", ph: "e.g. Chika Lounge" },
  { v: "text", label: "💬 Text channel", ph: "e.g. #general" },
  { v: "external", label: "🔗 External link", ph: "e.g. Zoom, Google Meet, Twitch" },
  { v: "in_person", label: "📍 In person", ph: "Venue or meeting point" },
];

type Preset = { key: string; label: string; match: RegExp; apply: (f: EventInput) => Partial<EventInput> };
const PRESETS: Preset[] = [
  { key: "bday", label: "🎂 Birthday", match: /birthday/i, apply: (f) => ({ start_time: null, end_time: null, rsvp_enabled: false, recurrence: { freq: "yearly", interval: 1 }, location_type: "none", title: f.title }) },
  { key: "hangout", label: "🎧 Hangout / VC", match: /vc|hangout/i, apply: () => ({ start_time: "21:00", end_time: "23:00", location_type: "voice", rsvp_enabled: true }) },
  { key: "gaming", label: "🎮 Game night", match: /gam/i, apply: () => ({ start_time: "20:00", end_time: "22:00", location_type: "voice", rsvp_enabled: true }) },
  { key: "server", label: "🎉 Server event", match: /community/i, apply: () => ({ start_time: "20:00", end_time: "22:00", rsvp_enabled: true, reminders: [1440, 60] }) },
  { key: "milestone", label: "🏆 Milestone", match: /milestone/i, apply: () => ({ start_time: null, end_time: null, rsvp_enabled: false }) },
  { key: "announce", label: "📣 Announcement", match: /announce/i, apply: () => ({ start_time: null, end_time: null, rsvp_enabled: false, location_type: "text" }) },
];

function blank(date: string): EventInput {
  return {
    title: "", cover_url: null, description: "", start_date: date, end_date: null, start_time: null, end_time: null,
    category_id: null, color: null, host_user_id: null, host_name: null, location_type: "none", location_value: null,
    location_url: null, rsvp_enabled: false, visibility: "everyone", visible_roles: [], reminders: [], attachments: [],
    recurrence: null,
  };
}

function fromEvent(e: CalEvent): EventInput {
  const { status: _s, rejection_reason: _r, created_by: _c, created_by_name: _n, created_at: _a, updated_at: _u, ...rest } = e;
  return rest;
}

function Section({ title, hint, open, children }: { title: string; hint?: string; open?: boolean; children: ReactNode }) {
  // opens itself when it becomes relevant (e.g. a preset fills it), but never closes on the user
  const [isOpen, setOpen] = useState(!!open);
  useEffect(() => { if (open) setOpen(true); }, [open]);
  return (
    <details className="fsec" open={isOpen} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary><span>{title}</span>{hint && <small className="muted">{hint}</small>}</summary>
      <div className="fsec-body">{children}</div>
    </details>
  );
}

export function EventForm({ event, date, copy }: { event?: CalEvent; date?: string; copy?: CalEvent }) {
  const { categories, me, settings, store, run, setModal, serverRoles, today, toast } = useApp();
  const [f, setF] = useState<EventInput>(() => {
    if (event) return fromEvent(event);
    if (copy) return { ...fromEvent(copy), id: undefined, title: `${copy.title} (copy)` };
    return blank(date ?? today);
  });
  const src = event ?? copy;
  const [multiDay, setMultiDay] = useState(!!src?.end_date && src.end_date !== src.start_date);
  const [allDay, setAllDay] = useState(src ? !src.start_time : true);
  const [customRepeat, setCustomRepeat] = useState(() => {
    const r = src?.recurrence;
    return !!r && (r.interval > 1 || !!r.until || !!r.count || (r.byWeekday?.length ?? 0) > 1 || r.monthlyMode === "nth");
  });
  const [saving, setSaving] = useState(false);
  const [linkName, setLinkName] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const set = (p: Partial<EventInput>) => setF((x) => ({ ...x, ...p }));
  const setR = (p: Partial<Recurrence>) => setF((x) => ({ ...x, recurrence: { ...(x.recurrence ?? { freq: "weekly", interval: 1 }), ...p } }));
  const direct = publishesDirectly(me, settings);
  const cat = categories.find((c) => c.id === f.category_id);
  const wd = weekday(f.start_date);
  const dayOfMonth = parse(f.start_date).d;

  const repeatValue = !f.recurrence ? "none" : customRepeat ? "custom" : f.recurrence.freq;
  const errors = useMemo(() => {
    const e: string[] = [];
    if (!f.title.trim()) e.push("Give your event a name.");
    if (multiDay && f.end_date && f.end_date < f.start_date) e.push("The end date is before the start date.");
    if (!allDay && !f.start_time) e.push("Pick a start time, or mark it as all-day.");
    if (f.visibility === "roles" && f.visible_roles.length === 0) e.push("Pick at least one role who can see this event.");
    return e;
  }, [f, multiDay, allDay]);

  function pickPreset(p: Preset) {
    const c = categories.find((x) => p.match.test(x.name));
    const patch = p.apply(f);
    set({ ...patch, category_id: c?.id ?? f.category_id });
    if ("start_time" in patch) setAllDay(!patch.start_time);
    if (p.key === "bday") setCustomRepeat(false);
  }

  async function save() {
    if (errors.length) { toast(errors[0], "error"); return; }
    setSaving(true);
    const payload: EventInput = {
      ...f,
      title: f.title.trim(),
      end_date: multiDay ? f.end_date : null,
      start_time: allDay ? null : f.start_time,
      end_time: allDay ? null : f.end_time || null,
      visible_roles: f.visibility === "roles" ? f.visible_roles : [],
      location_value: f.location_type === "none" ? null : f.location_value,
      location_url: f.location_type === "none" ? null : f.location_url,
    };
    const saved = await run(() => store.saveEvent(payload), event ? "Event updated." : direct ? "Event published! 🎉" : "Submitted! A mod will review it soon. 💌");
    setSaving(false);
    if (!saved) return;
    if (!event && saved.status === "approved") store.announce(saved.id).catch(() => undefined);
    setModal({ kind: "event", occurrence: { key: `${saved.id}:${saved.start_date}`, event: saved, date: saved.start_date, endDate: saved.end_date ?? saved.start_date } });
  }

  async function uploadAttachment(file: File | undefined) {
    if (!file) return;
    try {
      const url = await store.uploadFile(file, "attachments");
      const kind: Attachment["kind"] = file.type.startsWith("image/") ? "image" : "file";
      set({ attachments: [...f.attachments, { kind, url, name: file.name }] });
    } catch (e) { toast((e as Error).message, "error"); }
  }

  return (
    <Modal onClose={() => setModal(null)} label={event ? "Edit event" : "New event"} wide>
      <form className="eform" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <h2>{event ? "Edit event" : "Add to the calendar"}</h2>
        {!event && (
          <div className="presets" role="group" aria-label="Quick event type">
            {PRESETS.map((p) => (
              <button type="button" key={p.key} className={`preset ${cat && p.match.test(cat.name) ? "on" : ""}`} onClick={() => pickPreset(p)}>{p.label}</button>
            ))}
          </div>
        )}

        <label className="field">
          <span className="label">Event name *</span>
          <input autoFocus value={f.title} maxLength={200} placeholder="e.g. Friday Night VC Hangout" onChange={(e) => set({ title: e.target.value })} />
        </label>

        <div className="grid2">
          <label className="field">
            <span className="label">Event type</span>
            <select value={f.category_id ?? ""} onChange={(e) => set({ category_id: e.target.value || null })}>
              <option value="">— None —</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="label">{multiDay ? "Starts" : "Date"} *</span>
            <input type="date" required value={f.start_date} onChange={(e) => set({ start_date: e.target.value })} />
          </label>
        </div>

        <div className="row gap wrap">
          <label className="check"><input type="checkbox" checked={allDay} onChange={(e) => { setAllDay(e.target.checked); if (!e.target.checked && !f.start_time) set({ start_time: "20:00", end_time: "22:00" }); }} /> All day</label>
          <label className="check"><input type="checkbox" checked={multiDay} onChange={(e) => { setMultiDay(e.target.checked); if (e.target.checked && !f.end_date) set({ end_date: f.start_date }); }} /> Spans several days</label>
        </div>

        {(multiDay || !allDay) && (
          <div className="grid3">
            {multiDay && (
              <label className="field"><span className="label">Ends</span>
                <input type="date" min={f.start_date} value={f.end_date ?? ""} onChange={(e) => set({ end_date: e.target.value })} />
              </label>
            )}
            {!allDay && (
              <>
                <label className="field"><span className="label">Start time</span>
                  <input type="time" value={f.start_time ?? ""} onChange={(e) => set({ start_time: e.target.value || null })} /></label>
                <label className="field"><span className="label">End time</span>
                  <input type="time" value={f.end_time ?? ""} onChange={(e) => set({ end_time: e.target.value || null })} /></label>
              </>
            )}
          </div>
        )}
        {!allDay && <p className="fine">Times are in {settings.timezone.replace("_", " ")} time.</p>}

        <label className="field">
          <span className="label">Repeats</span>
          <select value={repeatValue} onChange={(e) => {
            const v = e.target.value;
            if (v === "none") { set({ recurrence: null }); setCustomRepeat(false); }
            else if (v === "custom") { setCustomRepeat(true); setR({ freq: f.recurrence?.freq ?? "weekly", interval: f.recurrence?.interval ?? 1, byWeekday: f.recurrence?.byWeekday ?? [wd] }); }
            else { setCustomRepeat(false); set({ recurrence: { freq: v as Freq, interval: 1, byWeekday: v === "weekly" ? [wd] : undefined } }); }
          }}>
            <option value="none">Does not repeat</option>
            <option value="daily">Every day</option>
            <option value="weekly">Every week on {WEEKDAYS[wd]}</option>
            <option value="monthly">Every month on day {dayOfMonth}</option>
            <option value="yearly">Every year on {formatDate(f.start_date)}</option>
            <option value="custom">Custom…</option>
          </select>
        </label>

        {f.recurrence && customRepeat && (
          <div className="repeat-box">
            <div className="row gap-s wrap">
              <span>Every</span>
              <input type="number" min={1} max={99} className="num-input" value={f.recurrence.interval} onChange={(e) => setR({ interval: Math.max(1, Number(e.target.value) || 1) })} />
              <select value={f.recurrence.freq} onChange={(e) => setR({ freq: e.target.value as Freq })}>
                <option value="daily">day(s)</option><option value="weekly">week(s)</option>
                <option value="monthly">month(s)</option><option value="yearly">year(s)</option>
              </select>
            </div>
            {f.recurrence.freq === "weekly" && (
              <div className="weekdays">
                {WEEKDAYS.map((w, i) => {
                  const on = (f.recurrence!.byWeekday ?? [wd]).includes(i);
                  return <button type="button" key={w} className={on ? "on" : ""} onClick={() => {
                    const cur = f.recurrence!.byWeekday ?? [wd];
                    const next = on ? cur.filter((x) => x !== i) : [...cur, i];
                    setR({ byWeekday: next.length ? next : [wd] });
                  }}>{w[0]}</button>;
                })}
              </div>
            )}
            {f.recurrence.freq === "monthly" && (
              <div className="row gap wrap">
                <label className="check"><input type="radio" checked={f.recurrence.monthlyMode !== "nth"} onChange={() => setR({ monthlyMode: "day" })} /> On day {dayOfMonth}</label>
                <label className="check"><input type="radio" checked={f.recurrence.monthlyMode === "nth"} onChange={() => setR({ monthlyMode: "nth" })} /> {describeRecurrence({ freq: "monthly", interval: 1, monthlyMode: "nth" }, f.start_date).replace("Every month ", "")}</label>
              </div>
            )}
            <div className="row gap-s wrap">
              <span>Ends</span>
              <select value={f.recurrence.until ? "until" : f.recurrence.count ? "count" : "never"} onChange={(e) => {
                const v = e.target.value;
                setR({ until: v === "until" ? f.start_date : null, count: v === "count" ? 10 : null });
              }}>
                <option value="never">never</option><option value="until">on date</option><option value="count">after…</option>
              </select>
              {f.recurrence.until && <input type="date" min={f.start_date} value={f.recurrence.until} onChange={(e) => setR({ until: e.target.value })} />}
              {f.recurrence.count && <><input type="number" min={1} className="num-input" value={f.recurrence.count} onChange={(e) => setR({ count: Math.max(1, Number(e.target.value) || 1) })} /> times</>}
            </div>
          </div>
        )}
        {f.recurrence && <p className="fine">🔁 {describeRecurrence(f.recurrence, f.start_date)}</p>}

        <p className="optional-note">Everything below is optional. Fill in only what your event needs.</p>

        <Section title="Description & cover" hint="image, details, color" open={!!(f.description || f.cover_url)}>
          <ImageField label="Cover image" value={f.cover_url} folder="covers" onChange={(v) => set({ cover_url: v })} />
          <div className="field">
            <span className="label">Description</span>
            <MarkdownEditor value={f.description} onChange={(v) => set({ description: v })} placeholder="What's happening? Program, dress code, what to bring…" />
          </div>
          <div className="row gap wrap">
            <label className="check"><input type="checkbox" checked={!f.color} onChange={(e) => set({ color: e.target.checked ? null : cat?.color ?? settings.brand_color })} /> Use the event type&apos;s color</label>
            {f.color && <input type="color" value={f.color} onChange={(e) => set({ color: e.target.value })} aria-label="Event color" />}
          </div>
        </Section>

        <Section title="Host & location" hint="who and where" open={!!(f.host_name || f.location_type !== "none")}>
          <div className="grid2">
            <label className="field"><span className="label">Host / organizer</span>
              <div className="row gap-s">
                <input value={f.host_name ?? ""} placeholder="Name or @handle" onChange={(e) => set({ host_name: e.target.value || null, host_user_id: null })} />
                {me && <button type="button" className="btn btn-small btn-light" onClick={() => set({ host_name: me.display_name ?? me.username, host_user_id: me.id })}>Me</button>}
              </div>
            </label>
            <label className="field"><span className="label">Where</span>
              <select value={f.location_type} onChange={(e) => set({ location_type: e.target.value as LocationType })}>
                {LOCATIONS.map((l) => <option key={l.v} value={l.v}>{l.label}</option>)}
              </select>
            </label>
          </div>
          {f.location_type !== "none" && (
            <div className="grid2">
              <label className="field"><span className="label">Place / channel name</span>
                <input value={f.location_value ?? ""} placeholder={LOCATIONS.find((l) => l.v === f.location_type)?.ph} onChange={(e) => set({ location_value: e.target.value || null })} /></label>
              <label className="field"><span className="label">Link (optional)</span>
                <input type="url" value={f.location_url ?? ""} placeholder={f.location_type === "voice" || f.location_type === "text" ? "https://discord.com/channels/…" : "https://…"} onChange={(e) => set({ location_url: e.target.value || null })} /></label>
            </div>
          )}
        </Section>

        <Section title="RSVP & visibility" hint="attendance, who can see it" open={f.rsvp_enabled || f.visibility === "roles"}>
          <label className="check"><input type="checkbox" checked={f.rsvp_enabled} onChange={(e) => set({ rsvp_enabled: e.target.checked })} /> Track attendance (Going / Interested / Can&apos;t make it)</label>
          <div className="row gap wrap">
            <label className="check"><input type="radio" checked={f.visibility === "everyone"} onChange={() => set({ visibility: "everyone" })} /> Everyone can see this</label>
            <label className="check"><input type="radio" checked={f.visibility === "roles"} onChange={() => set({ visibility: "roles" })} /> Only selected server roles</label>
          </div>
          {f.visibility === "roles" && (
            serverRoles.length === 0 ? <p className="muted small">No server roles set up yet. An admin can add them in Dashboard → Members & roles.</p> : (
              <div className="rolepick">
                {serverRoles.map((r) => {
                  const on = f.visible_roles.includes(r.id);
                  return <button type="button" key={r.id} className={on ? "on" : ""} style={{ ["--c" as string]: r.color ?? "#5865f2" }}
                    onClick={() => set({ visible_roles: on ? f.visible_roles.filter((x) => x !== r.id) : [...f.visible_roles, r.id] })}>@{r.name}</button>;
                })}
              </div>
            )
          )}
        </Section>

        <Section title="Discord reminders" hint={f.reminders.length ? `${f.reminders.length} set` : "none"} open={f.reminders.length > 0}>
          <p className="muted small">The bot will post a reminder in the events channel this long before the event starts{allDay ? " (all-day events count from midnight)" : ""}.</p>
          <div className="rolepick">
            {REMINDER_PRESETS.map(([mins, label]) => {
              const on = f.reminders.includes(mins);
              return <button type="button" key={mins} className={on ? "on" : ""} onClick={() => set({ reminders: on ? f.reminders.filter((x) => x !== mins) : [...f.reminders, mins].sort((a, b) => a - b) })}>{label}</button>;
            })}
          </div>
          <div className="row gap-s">
            <span className="small">Custom:</span>
            <input type="number" min={1} className="num-input" placeholder="min" id="custom-rem" />
            <button type="button" className="btn btn-small btn-light" onClick={() => {
              const el = document.getElementById("custom-rem") as HTMLInputElement;
              const v = Number(el.value);
              if (v > 0 && !f.reminders.includes(v)) set({ reminders: [...f.reminders, v].sort((a, b) => a - b) });
              el.value = "";
            }}>Add minutes</button>
            {f.reminders.filter((r) => !REMINDER_PRESETS.some(([m]) => m === r)).map((r) => (
              <button type="button" key={r} className="tag" onClick={() => set({ reminders: f.reminders.filter((x) => x !== r) })}>{r} min ×</button>
            ))}
          </div>
        </Section>

        <Section title="Attachments" hint={f.attachments.length ? `${f.attachments.length} added` : "images, links, documents"} open={f.attachments.length > 0}>
          {f.attachments.length > 0 && (
            <ul className="attlist">
              {f.attachments.map((a, i) => (
                <li key={i}>{a.kind === "image" ? "🖼️" : a.kind === "file" ? "📄" : "🔗"} <a href={safeHref(a.url)} target="_blank" rel="noreferrer">{a.name || a.url}</a>
                  <button type="button" className="linkish small" onClick={() => set({ attachments: f.attachments.filter((_, j) => j !== i) })}>remove</button></li>
              ))}
            </ul>
          )}
          <div className="row gap-s wrap">
            <input placeholder="Link title" value={linkName} onChange={(e) => setLinkName(e.target.value)} />
            <input type="url" placeholder="https://…" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} />
            <button type="button" className="btn btn-small btn-light" disabled={!/^https?:\/\//.test(linkUrl)} onClick={() => {
              set({ attachments: [...f.attachments, { kind: "link", url: linkUrl, name: linkName || linkUrl }] }); setLinkName(""); setLinkUrl("");
            }}>Add link</button>
            <label className="btn btn-small btn-light">Upload file<input type="file" hidden onChange={(e) => uploadAttachment(e.target.files?.[0])} /></label>
          </div>
        </Section>

        <div className="eform-foot">
          <span className="muted small">
            {direct ? (isAdmin(me) ? "Publishes immediately." : "As a contributor, this publishes immediately.") : "📝 This goes to the review queue. A mod will approve it before it shows up for everyone."}
          </span>
          <span className="spacer" />
          <button type="button" className="btn btn-light" onClick={() => setModal(null)}>Cancel</button>
          <button type="submit" className="btn btn-acc" disabled={saving}>{saving ? "Saving…" : event ? "Save changes" : direct ? "Publish event" : "Submit for review"}</button>
        </div>
      </form>
    </Modal>
  );
}
