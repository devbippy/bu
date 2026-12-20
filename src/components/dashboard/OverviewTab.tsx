"use client";
import Link from "next/link";
import { addDays, formatDate } from "@/lib/dates";
import { canSubmit, isAdmin, isContributor, publishesDirectly, ROLE_LABEL } from "@/lib/permissions";
import { useApp } from "../AppProvider";

type Go = (t: "overview" | "events" | "review" | "images" | "categories" | "members" | "settings") => void;

export function OverviewTab({ go }: { go: Go }) {
  const { me, events, occurrences, today, settings, setModal, rsvps, store } = useApp();
  const admin = isAdmin(me);
  const mine = events.filter((e) => e.created_by === me?.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const week = occurrences(today, addDays(today, 7), { unfiltered: true });
  const myRsvps = rsvps.filter((r) => r.user_id === me?.id && r.status !== "not_going" && r.occurrence_date >= today);

  return (
    <>
      <h1>Hi, {me?.display_name ?? me?.username}! 👋</h1>
      <p className="dash-sub">
        You&apos;re a <b>{ROLE_LABEL[me!.role]}</b>.{" "}
        {admin ? "You can approve submissions, edit everything and manage the calendar."
          : isContributor(me) ? (publishesDirectly(me, settings) ? "Your events publish right away, and you can edit your own events." : "You can submit events (reviewed by mods) and edit your own.")
          : settings.allow_member_submissions ? "You can suggest events. A mod reviews them before they're published." : "You can RSVP, vote on monthly images and add memories."}
      </p>

      <div className="stats">
        {admin && <button className="stat" style={{ border: 0, borderLeft: 0, textAlign: "left", cursor: "pointer", font: "inherit", color: "inherit", background: "none" }} onClick={() => go("review")}><b>{events.filter((e) => e.status === "pending").length}</b><span>pending submissions</span></button>}
        <div className="stat"><b>{events.filter((e) => e.status === "approved").length}</b><span>published events</span></div>
        <div className="stat"><b>{week.length}</b><span>happening this week</span></div>
        <div className="stat"><b>{myRsvps.length}</b><span>upcoming RSVPs</span></div>
      </div>

      <div className="section">
        <div className="row gap wrap">
          <h2 style={{ margin: 0, flex: 1 }}>Quick actions</h2>
        </div>
        <div className="row gap-s wrap" style={{ marginTop: 12 }}>
          {canSubmit(me, settings) && <button className="btn btn-acc" onClick={() => setModal({ kind: "form", date: today })}>+ {publishesDirectly(me, settings) ? "New event" : "Suggest an event"}</button>}
          <button className="btn btn-light" onClick={() => go("images")}>🖼️ Submit a monthly image</button>
          <button className="btn btn-light" onClick={() => setModal({ kind: "profile" })}>🎂 Set my birthday</button>
          <Link className="btn btn-light" href="/">📅 Open calendar</Link>
          {admin && <button className="btn btn-light" onClick={() => go("settings")}>🎨 Customize the site</button>}
        </div>
      </div>

      <div className="section">
        <h2>My submissions</h2>
        {mine.length === 0 ? <p className="muted">You haven&apos;t added any events yet.</p> : (
          <div className="table-wrap" style={{ boxShadow: "none", border: "1px solid var(--line)" }}>
            <table className="tbl">
              <thead><tr><th>Event</th><th>Date</th><th>Status</th><th /></tr></thead>
              <tbody>
                {mine.slice(0, 8).map((e) => (
                  <tr key={e.id}>
                    <td><b>{e.title}</b></td>
                    <td>{formatDate(e.start_date, { short: true, year: true })}</td>
                    <td>
                      <span className={`status status-${e.status}`}>{e.status}</span>
                      {e.status === "rejected" && e.rejection_reason && <div className="fine">“{e.rejection_reason}”</div>}
                    </td>
                    <td className="actions"><button className="btn btn-small btn-light" onClick={() => setModal({ kind: "event", occurrence: { key: `${e.id}:${e.start_date}`, event: e, date: e.start_date, endDate: e.end_date ?? e.start_date } })}>View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {store.mode === "supabase" && admin && (
        <div className="section">
          <h2>Discord bot</h2>
          <p className="muted small">Announcements and reminders are posted by the server using the <code>DISCORD_WEBHOOK_URL</code> and <code>DISCORD_BOT_TOKEN</code> environment variables. See the README for setup.</p>
        </div>
      )}
    </>
  );
}
