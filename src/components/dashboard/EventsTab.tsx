"use client";
import { useState } from "react";
import { formatDate, formatTimeRange } from "@/lib/dates";
import { canEdit, canSubmit, isAdmin } from "@/lib/permissions";
import { describeRecurrence } from "@/lib/recurrence";
import type { CalEvent } from "@/lib/types";
import { useApp } from "../AppProvider";
import { useDialog } from "../ui/Dialog";

export function EventsTab() {
  const { me, events, categories, categoryOf, setModal, store, run, settings, today } = useApp();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [cat, setCat] = useState("all");
  const [when, setWhen] = useState<"upcoming" | "past" | "all">("upcoming");
  const admin = isAdmin(me);
  const dialog = useDialog();
  const list = events
    .filter((e) => admin || e.created_by === me?.id)
    .filter((e) => status === "all" || e.status === status)
    .filter((e) => cat === "all" || e.category_id === cat)
    .filter((e) => {
      if (when === "all" || e.recurrence) return true;
      const end = e.end_date ?? e.start_date;
      return when === "upcoming" ? end >= today : end < today;
    })
    .filter((e) => !q || `${e.title} ${e.host_name ?? ""} ${e.created_by_name ?? ""}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (when === "past" ? b.start_date.localeCompare(a.start_date) : a.start_date.localeCompare(b.start_date)));

  const open = (e: CalEvent) => setModal({ kind: "event", occurrence: { key: `${e.id}:${e.start_date}`, event: e, date: e.start_date, endDate: e.end_date ?? e.start_date } });
  const duplicate = (e: CalEvent) => setModal({ kind: "form", copy: e });

  return (
    <>
      <div className="row gap wrap">
        <h1 style={{ flex: 1 }}>{admin ? "All events" : "My events"}</h1>
        {canSubmit(me, settings) && <button className="btn btn-acc" onClick={() => setModal({ kind: "form", date: today })}>+ New event</button>}
      </div>
      <p className="dash-sub">{admin ? "Create, edit and delete any event. Recurring events are listed once." : "Events you've created or submitted."}</p>
      <div className="filters-row">
        <input type="search" placeholder="Search title, host, creator…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="seg">
          {(["upcoming", "past", "all"] as const).map((w) => <button key={w} className={when === w ? "on" : ""} onClick={() => setWhen(w)}>{w[0].toUpperCase() + w.slice(1)}</button>)}
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="all">Any status</option><option value="approved">Published</option><option value="pending">Pending</option><option value="rejected">Declined</option>
        </select>
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Event type">
          <option value="all">All types</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
        </select>
      </div>
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>Event</th><th>When</th><th className="hide-sm-col">Type</th><th>Status</th>{admin && <th className="hide-sm-col">Added by</th>}<th /></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={6} className="muted" style={{ textAlign: "center", padding: 30 }}>No events match.</td></tr>}
            {list.map((e) => {
              const c = categoryOf(e);
              return (
                <tr key={e.id}>
                  <td>
                    <button className="linkish" style={{ fontSize: 14, color: "var(--ink)", textAlign: "left" }} onClick={() => open(e)}>{e.title}</button>
                    {e.visibility === "roles" && <span title="Restricted to roles"> 🔒</span>}
                    {e.recurrence && <div className="fine">🔁 {describeRecurrence(e.recurrence, e.start_date)}</div>}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>{formatDate(e.start_date, { short: true, year: true })}<div className="fine">{formatTimeRange(e.start_time, e.end_time)}</div></td>
                  <td className="hide-sm-col">{c ? <span className="tag" style={{ ["--c" as string]: c.color }}>{c.emoji} {c.name}</span> : <span className="muted">—</span>}</td>
                  <td><span className={`status status-${e.status}`}>{e.status === "approved" ? "published" : e.status}</span></td>
                  {admin && <td className="small hide-sm-col">{e.created_by_name ?? "—"}</td>}
                  <td>
                    <div className="actions">
                      {canEdit(me, e) && <button className="btn btn-small btn-light" onClick={() => setModal({ kind: "form", event: e })}>Edit</button>}
                      {canSubmit(me, settings) && <button className="btn btn-small btn-light" title="Duplicate" onClick={() => duplicate(e)}>⧉</button>}
                      {canEdit(me, e) && <button className="btn btn-small btn-bad-outline" onClick={async () => { if (await dialog({ title: `Delete "${e.title}"?`, message: e.recurrence ? "This deletes every date in the series. This can't be undone." : "This can't be undone.", confirm: "Delete", danger: true })) run(() => store.deleteEvent(e.id), "Deleted."); }}>Delete</button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
