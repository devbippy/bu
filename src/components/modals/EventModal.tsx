"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useState } from "react";
import { formatRange, formatTimeRange } from "@/lib/dates";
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
      <h3>📸 Memories</h3>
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
  const { events, me, store, run, rsvps, setModal, categoryOf, colorOf, settings, today, serverRoles, toast } = useApp();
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

  return (
    <Modal onClose={close} label={e.title} wide>
      <div className="ev" style={{ ["--c" as string]: color }}>
        {e.cover_url ? <div className="ev-cover"><img src={e.cover_url} alt="" /></div> : <div className="ev-band" />}
        <div className="ev-body">
          <div className="row gap-s wrap">
            {cat && <span className="tag" style={{ ["--c" as string]: cat.color }}>{cat.emoji} {cat.name}</span>}
            {e.status === "pending" && <span className="tag tag-warn">⏳ Pending review</span>}
            {e.status === "rejected" && <span className="tag tag-bad">Not approved{e.rejection_reason ? `: ${e.rejection_reason}` : ""}</span>}
            {e.visibility === "roles" && (
              <span className="tag tag-lock">🔒 {e.visible_roles.map((r) => serverRoles.find((x) => x.id === r)?.name ?? r).join(", ")}</span>
            )}
            {isPast && <span className="tag tag-muted">Past event</span>}
          </div>
          <h2 className="ev-title">{e.title}</h2>

          <dl className="ev-facts">
            <div><dt>🗓️</dt><dd>{formatRange(o.date, o.endDate !== o.date ? o.endDate : null)}<br /><span className="muted">{formatTimeRange(e.start_time, e.end_time)}{e.start_time && ` (${settings.timezone.replace("_", " ")} time)`}</span></dd></div>
            {e.recurrence && <div><dt>🔁</dt><dd>{describeRecurrence(e.recurrence, e.start_date)}</dd></div>}
            {e.location_type !== "none" && (e.location_value || e.location_url) && (
              <div><dt>{LOCATION_ICON[e.location_type]}</dt><dd>
                <span className="muted small">{LOCATION_LABEL[e.location_type]}</span><br />
                {safeHref(e.location_url) ? <a href={safeHref(e.location_url)} target="_blank" rel="noreferrer">{e.location_value || e.location_url}</a> : e.location_value}
              </dd></div>
            )}
            {e.host_name && <div><dt>🎤</dt><dd>Hosted by <b>{e.host_name}</b></dd></div>}
          </dl>

          {e.description && <Markdown>{e.description}</Markdown>}

          {e.attachments.length > 0 && (
            <section className="ev-section">
              <h3>📎 Attachments</h3>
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
              <h3>{isPast ? "Who came" : "Are you coming?"}</h3>
              {!isPast && (
                <div className="rsvp">
                  {([["going", "✅ Going"], ["interested", "⭐ Interested"], ["not_going", "Can't make it"]] as const).map(([s, label]) => (
                    <button key={s} className={`btn btn-small ${mine?.status === s ? "" : "btn-light"}`} onClick={() => rsvp(s)}>{label}</button>
                  ))}
                </div>
              )}
              <p className="muted small">{going.length} going · {interested.length} interested</p>
              <div className="stack">
                {[...going, ...interested].slice(0, 16).map((r) => (
                  <span key={r.user_id} className={r.status === "interested" ? "faded" : ""}><Avatar src={r.avatar_url} name={r.username} size={30} /></span>
                ))}
              </div>
            </section>
          )}

          {!o.virtual && isPast && <Memories o={o} />}

          <div className="ev-actions">
            <a className="btn btn-light btn-small" href={googleCalendarUrl(o, settings.timezone, link)} target="_blank" rel="noreferrer">+ Google Calendar</a>
            <button className="btn btn-light btn-small" onClick={() => downloadICS(o, settings.timezone, link)}>⬇ .ics</button>
            {!o.virtual && <button className="btn btn-light btn-small" onClick={() => { navigator.clipboard?.writeText(link); toast("Link copied!"); }}>🔗 Copy link</button>}
            <span className="spacer" />
            {isAdmin(me) && e.status === "pending" && (
              <>
                <button className="btn btn-small btn-ok" onClick={() => run(() => store.reviewEvent(e.id, "approved"), "Approved and published!").then(close)}>Approve</button>
                <button className="btn btn-small btn-bad" onClick={async () => {
                  const reason = await dialog({ title: "Decline this submission?", input: { label: "Reason (the submitter will see this)", placeholder: "e.g. Clashes with the Christmas party, can we move it?", optional: true }, confirm: "Decline", danger: true });
                  if (reason === null) return;
                  run(() => store.reviewEvent(e.id, "rejected", reason || undefined), "Submission declined.").then(close);
                }}>Decline</button>
              </>
            )}
            {editable && <button className="btn btn-small" onClick={() => setModal({ kind: "form", event: e })}>Edit</button>}
            {editable && <button className="btn btn-small btn-bad-outline" onClick={remove}>Delete</button>}
          </div>
          {e.created_by_name && !o.virtual && <p className="fine">Added by {e.created_by_name}</p>}
        </div>
      </div>
    </Modal>
  );
}
