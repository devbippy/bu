"use client";
/* eslint-disable @next/next/no-img-element */
import { formatRange, formatTimeRange } from "@/lib/dates";
import { describeRecurrence } from "@/lib/recurrence";
import { useApp } from "../AppProvider";
import { useDialog } from "../ui/Dialog";
import { Markdown } from "../ui/Markdown";

export function ReviewTab() {
  const { events, store, run, setModal, categoryOf, colorOf } = useApp();
  const dialog = useDialog();
  const pending = events.filter((e) => e.status === "pending").sort((a, b) => a.created_at.localeCompare(b.created_at));
  return (
    <>
      <h1>Review queue</h1>
      <p className="dash-sub">Member submissions wait here until a mod approves them. Approved events are announced in Discord automatically.</p>
      {pending.length === 0 && <p className="empty">All caught up! No submissions waiting. ✨</p>}
      {pending.map((e) => {
        const c = categoryOf(e);
        return (
          <div key={e.id} className="review-card" style={{ ["--c" as string]: colorOf(e) }}>
            <div className="cover">{e.cover_url ? <img src={e.cover_url} alt="" /> : c?.emoji ?? "📅"}</div>
            <div>
              <div className="row gap-s wrap">{c && <span className="tag" style={{ ["--c" as string]: c.color }}>{c.emoji} {c.name}</span>}<span className="muted small">submitted by <b>{e.created_by_name}</b></span></div>
              <h3>{e.title}</h3>
              <p className="muted small" style={{ margin: "0 0 6px" }}>
                {formatRange(e.start_date, e.end_date)} · {formatTimeRange(e.start_time, e.end_time)}
                {e.recurrence && ` · 🔁 ${describeRecurrence(e.recurrence, e.start_date)}`}
                {e.location_value && ` · ${e.location_value}`}
              </p>
              {e.description && <Markdown>{e.description}</Markdown>}
              <div className="row gap-s wrap" style={{ marginTop: 10 }}>
                <button className="btn btn-small btn-ok" onClick={() => run(() => store.reviewEvent(e.id, "approved"), `"${e.title}" is now live!`)}>✓ Approve</button>
                <button className="btn btn-small btn-light" onClick={() => setModal({ kind: "form", event: e })}>Edit first</button>
                <button className="btn btn-small btn-bad-outline" onClick={async () => {
                  const reason = await dialog({ title: `Decline "${e.title}"?`, input: { label: "Reason (the submitter will see this)", placeholder: "e.g. We already have a game night that week", optional: true }, confirm: "Decline", danger: true });
                  if (reason === null) return;
                  run(() => store.reviewEvent(e.id, "rejected", reason || undefined), "Submission declined.");
                }}>Decline</button>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}
