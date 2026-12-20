"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useState } from "react";
import { formatRange, formatTime, formatTimeRange, MONTHS, parse, weekday, WEEKDAYS } from "@/lib/dates";
import { downloadICS, googleCalendarUrl } from "@/lib/ics";
import { canEdit, isAdmin } from "@/lib/permissions";
import { describeRecurrence } from "@/lib/recurrence";
import { safeHref } from "@/lib/url";
import type { Memory, Occurrence, RsvpStatus } from "@/lib/types";
import { useApp } from "../AppProvider";
import { Avatar } from "../ui/Avatar";
import { Markdown } from "../ui/Markdown";
import { useDialog } from "../ui/Dialog";
import { Modal } from "../ui/Modal";
import { relWhen, useRsvp } from "../calendar/bits";

const LOCATION_ICON = { none: "", voice: "🔊", text: "💬", external: "🔗", in_person: "📍" } as const;
const LOCATION_LABEL = { none: "", voice: "Voice channel", text: "Text channel", external: "Online", in_person: "In person" } as const;

function Memories({ o }: { o: Occurrence }) {
  const { store, me, run, toast } = useApp();
  const [list, setList] = useState<Memory[]>([]);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => setList((await store.listMemories(o.event.id)).filter((m) => m.occurrence_date === o.date)), [store, o]);
  useEffect(() => { load(); }, [load]);

  async function add(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const url = await store.uploadFile(file, "memories");
      await store.addMemory({ event_id: o.event.id, occurrence_date: o.date, image_url: url, caption: caption.trim() || null });
      setCaption("");
      await load();
      toast("Memory added to the scrapbook 📸");
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(false); }
  }

  return (
    <section className="ev-section">
      <h3>Memories</h3>
      {list.length === 0 && <p className="muted small">No photos yet{me ? " — add the first one!" : "."}</p>}
      <div className="memories">
        {list.map((m) => (
          <figure key={m.id}>
            <a href={safeHref(m.image_url)} target="_blank" rel="noreferrer"><img src={m.image_url} alt={m.caption ?? ""} /></a>
            <figcaption>
              {m.caption && <span>{m.caption}</span>}
              <small>— {m.added_by_name}</small>
              {(me?.id === m.added_by || isAdmin(me)) && (
                <button className="linkish small" onClick={() => run(() => store.deleteMemory(m.id)).then(load)}>remove</button>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
      {me && (
        <div className="row gap-s">
          <input placeholder="Caption (optional)" value={caption} onChange={(e) => setCaption(e.target.value)} />
          <label className={`btn btn-small ${busy ? "disabled" : ""}`}>
            {busy ? "Uploading…" : "Add photo"}
            <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => add(e.target.files?.[0])} />
          </label>
        </div>
      )}
    </section>
  );
}

export function EventModal({ o: initial }: { o: Occurrence }) {
  const { events, me, store, run, rsvps, setModal, categoryOf, colorOf, settings, today, serverRoles, toast, refresh } = useApp();
  // re-read the event so edits and approvals show up without reopening
  const fresh = initial.virtual ? initial.event : events.find((x) => x.id === initial.event.id) ?? initial.event;
  const o: Occurrence = { ...initial, event: fresh };
  const e = o.event;
  const cat = categoryOf(e);
  const color = colorOf(e);
  const mine = rsvps.find((r) => r.event_id === e.id && r.occurrence_date === o.date && r.user_id === me?.id);
  const list = rsvps.filter((r) => r.event_id === e.id && r.occurrence_date === o.date);
  const going = list.filter((r) => r.status === "going");
  const interested = list.filter((r) => r.status === "interested");
  const isPast = o.endDate < today;
  const link = typeof window !== "undefined" ? `${window.location.origin}/?event=${encodeURIComponent(e.id)}&d=${o.date}` : "";
  const editable = !o.virtual && canEdit(me, e);
  const close = () => setModal(null);
  const dialog = useDialog();

  async function rsvp(s: RsvpStatus) {
    if (!me) { toast("Log in with Discord to RSVP.", "error"); return; }
    await run(() => store.setRsvp(e.id, o.date, mine?.status === s ? null : s));
  }

  async function share(copyOnly = false) {
    if (!copyOnly && typeof navigator.share === "function") {
      try { await navigator.share({ title: e.title, url: link }); return; } catch { /* cancelled */ return; }
    }
    await navigator.clipboard?.writeText(link);
    toast("Link copied!");
  }

  async function remove() {
    if (e.recurrence) {
      const choice = await dialog({
        title: `Delete "${e.title}"?`,
        message: "This event repeats. Remove just this date, or every date in the series?",
        choices: [{ value: "1", label: "Only this date" }, { value: "2", label: "Whole series", danger: true }],
      });
      if (choice === "1") {
        const { id, status: _s, rejection_reason: _r, created_by: _c, created_by_name: _n, created_at: _a, updated_at: _u, ...rest } = e;
        await run(() => store.saveEvent({ ...rest, id, recurrence: { ...e.recurrence!, exdates: [...(e.recurrence!.exdates ?? []), o.date] } }), "That date was removed.");
        close();
      } else if (choice === "2") {
        await run(() => store.deleteEvent(e.id), "Event series deleted.");
        close();
      }
      return;
    }
    if (!(await dialog({ title: `Delete "${e.title}"?`, message: "This can't be undone.", confirm: "Delete", danger: true }))) return;
    await run(() => store.deleteEvent(e.id), "Event deleted.");
    close();
  }

  const r = useRsvp(o);
  const [calOpen, setCalOpen] = useState(false);
  const names = going.slice(0, 2).map((x) => x.username);
  const peopleLine = going.length === 0 ? (isPast ? "No RSVPs were recorded." : "No one yet. Be the first!")
    : going.length === 1 ? `${names[0]} ${isPast ? "went" : "is in"}`
    : going.length === 2 ? `${names[0]} and ${names[1]} ${isPast ? "went" : "are in"}`
    : `${names[0]}, ${names[1]} and ${going.length - 2} more ${isPast ? "went" : "are in"}`;
  const { m, d } = parse(o.date);
  const multi = o.endDate !== o.date;

  return (
    <Modal onClose={close} label={e.title} wide>
      <div className="ev" style={{ ["--c" as string]: color }}>
        <header className="ev-hero">
          <div className="ev-hero-top">
            {!o.virtual && <button className="btn btn-line btn-small" onClick={() => share()}>Share</button>}
          </div>
          <svg className="ev-star" viewBox="0 0 100 100" aria-hidden><path fill="currentColor" d="M50 0c3 27 23 47 50 50-27 3-47 23-50 50-3-27-23-47-50-50C27 47 47 27 50 0Z" /></svg>
          <h2 className="ev-title x">{o.virtual === "birthday" && "🎂 "}{e.title}</h2>
        </header>

        <div className="ev-panel">
          <div className="ev-chips">
            {cat && <span className="tag tag-ink">{cat.emoji} {cat.name}</span>}
            <span className="tag tag-line">{isPast ? "Past event" : relWhen(today, o.date)}</span>
            {e.status === "pending" && <span className="tag tag-warn">Pending review</span>}
            {e.status === "rejected" && <span className="tag tag-bad">Not approved{e.rejection_reason ? `: ${e.rejection_reason}` : ""}</span>}
            {e.visibility === "roles" && (
              <span className="tag tag-lock">🔒 {e.visible_roles.map((x) => serverRoles.find((y) => y.id === x)?.name ?? x).join(", ")}</span>
            )}
            {e.host_name && <span className="by">by <b>{e.host_name}</b></span>}
          </div>

          <div className="ev-nums">
            <div><small>{multi ? "From" : WEEKDAYS[weekday(o.date)]}</small><b className="x">{d}<em>{MONTHS[m - 1].slice(0, 3)}</em></b></div>
            {multi ? (
              <div><small>Until</small><b className="x">{parse(o.endDate).d}<em>{MONTHS[parse(o.endDate).m - 1].slice(0, 3)}</em></b></div>
            ) : (
              <div><small>Starts</small><b className="x">{e.start_time ? clock(e.start_time) : "All"}<em>{e.start_time ? ampm(e.start_time) : "day"}</em></b></div>
            )}
            <div><small>Ends</small><b className="x">{e.end_time ? clock(e.end_time) : "—"}{e.end_time && <em>{ampm(e.end_time)}</em>}</b></div>
          </div>
          {(e.start_time || e.recurrence) && (
            <p className="fine">{formatRange(o.date, multi ? o.endDate : null)}{e.start_time && ` · ${formatTimeRange(e.start_time, e.end_time)} ${settings.timezone.replace("_", " ")} time`}{e.recurrence && ` · 🔁 ${describeRecurrence(e.recurrence, e.start_date)}`}</p>
          )}

          {e.location_type !== "none" && (e.location_value || e.location_url) && (
            <div className="ev-row">
              <span className="ico" aria-hidden>{LOCATION_ICON[e.location_type]}</span>
              <div className="main"><small>Where · {LOCATION_LABEL[e.location_type]}</small><span>{e.location_value || e.location_url}</span></div>
              {safeHref(e.location_url) && <a className="btn btn-line btn-small" href={safeHref(e.location_url)} target="_blank" rel="noreferrer">Open</a>}
            </div>
          )}

          {e.cover_url && <div className="ev-cover"><img src={e.cover_url} alt="" /></div>}
          {e.description && <div className="ev-desc"><Markdown>{e.description}</Markdown></div>}

          {e.attachments.length > 0 && (
            <section className="ev-section">
              <h3>Attachments</h3>
              <div className="attachments">
                {e.attachments.map((a, i) =>
                  a.kind === "image" ? (
                    <a key={i} href={safeHref(a.url)} target="_blank" rel="noreferrer" className="att-img"><img src={a.url} alt={a.name} /></a>
                  ) : (
                    <a key={i} href={safeHref(a.url)} target="_blank" rel="noreferrer" className="att-link">{a.kind === "file" ? "📄" : "🔗"} {a.name || a.url}</a>
                  ),
                )}
              </div>
            </section>
          )}

          {e.rsvp_enabled && !o.virtual && (
            <section className="ev-section">
              <h3>{isPast ? "Who came" : "Who's going"}</h3>
              <div className="ev-people">
                {going.length + interested.length > 0 && (
                  <div className="stack">
                    {[...going, ...interested].slice(0, 12).map((x) => (
                      <span key={x.user_id} className={x.status === "interested" ? "faded" : ""}><Avatar src={x.avatar_url} name={x.username} size={34} /></span>
                    ))}
                  </div>
                )}
                <p><b>{peopleLine}</b>{interested.length > 0 && <span className="muted"> · {interested.length} interested</span>}</p>
              </div>
              {!isPast && r.can && (
                <div className="rsvp">
                  {([["interested", "⭐ Interested"], ["not_going", "Can't make it"]] as const).map(([s, label]) => (
                    <button key={s} className={`btn btn-small ${mine?.status === s ? "" : "btn-line"}`} aria-pressed={mine?.status === s} onClick={() => rsvp(s)}>{label}</button>
                  ))}
                </div>
              )}
            </section>
          )}

          {!o.virtual && isPast && <Memories o={o} />}

          {(editable || (isAdmin(me) && e.status === "pending")) && (
            <div className="ev-mod">
              <span className="label">Manage</span>
              {isAdmin(me) && e.status === "pending" && (
                <>
                  <button className="btn btn-small btn-ok" onClick={() => run(() => store.reviewEvent(e.id, "approved"), "Approved and published!").then(close)}>Approve</button>
                  <button className="btn btn-small btn-bad-outline" onClick={async () => {
                    const reason = await dialog({ title: "Decline this submission?", input: { label: "Reason (the submitter will see this)", placeholder: "e.g. Clashes with the Christmas party, can we move it?", optional: true }, confirm: "Decline", danger: true });
                    if (reason === null) return;
                    run(() => store.reviewEvent(e.id, "rejected", reason || undefined), "Submission declined.").then(close);
                  }}>Decline</button>
                </>
              )}
              {editable && <button className="btn btn-small" onClick={() => setModal({ kind: "form", event: e })}>Edit</button>}
              {editable && <button className="btn btn-small btn-line" onClick={() => setModal({ kind: "form", copy: e, date: o.date })}>Duplicate</button>}
              {editable && <button className="btn btn-small btn-bad-outline" onClick={remove}>Delete</button>}
            </div>
          )}
          {e.created_by_name && !o.virtual && <p className="fine">Added by {e.created_by_name}</p>}
        </div>

        <footer className="ev-foot">
          <div className="pop">
            <button className="round" aria-label="Add to your calendar" aria-expanded={calOpen} title="Add to your calendar" onClick={() => setCalOpen(!calOpen)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18M12 13v5M9.5 15.5h5" /></svg>
            </button>
            {calOpen && (
              <div className="pop-menu">
                <a href={googleCalendarUrl(o, settings.timezone, link)} target="_blank" rel="noreferrer" onClick={() => setCalOpen(false)}>Google Calendar</a>
                <button onClick={() => { downloadICS(o, settings.timezone, link); setCalOpen(false); }}>Apple / Outlook (.ics)</button>
                {!o.virtual && <button onClick={() => { share(true); setCalOpen(false); }}>Copy link</button>}
              </div>
            )}
          </div>
          {r.can && !isPast ? (
            me ? (
              <button className={`btn btn-big ${mine?.status === "going" ? "" : "btn-acc"}`} aria-pressed={mine?.status === "going"} onClick={() => rsvp("going")}>
                {mine?.status === "going" ? "✓ You're going" : "I'm going"}
              </button>
            ) : (
              <button className="btn btn-big btn-discord" onClick={async () => { await store.signIn(); await refresh(); }}>Log in with Discord to RSVP</button>
            )
          ) : (
            <a className="btn btn-big btn-line" href={googleCalendarUrl(o, settings.timezone, link)} target="_blank" rel="noreferrer">Add to Google Calendar</a>
          )}
        </footer>
      </div>
    </Modal>
  );
}

function clock(t: string) { return formatTime(t).replace(/ (AM|PM)$/, ""); }
function ampm(t: string) { return Number(t.slice(0, 2)) >= 12 ? "pm" : "am"; }
