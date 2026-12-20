"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { isAdmin, isContributor } from "@/lib/permissions";
import { useApp } from "../AppProvider";
import { CategoriesTab } from "./CategoriesTab";
import { EventsTab } from "./EventsTab";
import { ImagesTab } from "./ImagesTab";
import { MembersTab } from "./MembersTab";
import { OverviewTab } from "./OverviewTab";
import { ReviewTab } from "./ReviewTab";
import { SettingsTab } from "./SettingsTab";

type Tab = "overview" | "events" | "review" | "images" | "categories" | "members" | "settings";

export function Dashboard() {
  const { me, ready, events, store, refresh } = useApp();
  const params = useSearchParams();
  const router = useRouter();
  const admin = isAdmin(me);
  const tabs: { id: Tab; label: string; badge?: number; show: boolean }[] = [
    { id: "overview", label: "🏠 Overview", show: true },
    { id: "events", label: isContributor(me) ? (admin ? "📅 All events" : "📅 My events") : "📅 My submissions", show: true },
    { id: "review", label: "✅ Review queue", badge: events.filter((e) => e.status === "pending").length, show: admin },
    { id: "images", label: "🖼️ Featured images", show: true },
    { id: "categories", label: "🏷️ Event types", show: admin },
    { id: "members", label: "👥 Members & roles", show: admin },
    { id: "settings", label: "⚙️ Calendar settings", show: admin },
  ];
  const requested = (params.get("tab") as Tab) || "overview";
  const tab = tabs.find((t) => t.id === requested && t.show)?.id ?? "overview";
  const go = (t: Tab) => router.replace(`/dashboard?tab=${t}`);

  if (!ready) return <main className="page"><div className="loading">Loading…</div></main>;
  if (!me) {
    return (
      <main className="page">
        <div className="gate panel">
          <h2>Members only</h2>
          <p className="muted">Log in with your Discord account to submit events, vote on monthly images and manage the calendar.</p>
          <button className="btn btn-discord" onClick={async () => { await store.signIn(); await refresh(); }}>Log in with Discord</button>
        </div>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="dash">
        <nav className="dash-nav" aria-label="Dashboard sections">
          {tabs.filter((t) => t.show).map((t) => (
            <button key={t.id} className={tab === t.id ? "on" : ""} onClick={() => go(t.id)}>
              {t.label} {!!t.badge && <span className="badge">{t.badge}</span>}
            </button>
          ))}
        </nav>
        <div>
          {tab === "overview" && <OverviewTab go={go} />}
          {tab === "events" && <EventsTab />}
          {tab === "review" && <ReviewTab />}
          {tab === "images" && <ImagesTab initialMonth={params.get("month")} />}
          {tab === "categories" && <CategoriesTab />}
          {tab === "members" && <MembersTab />}
          {tab === "settings" && <SettingsTab />}
        </div>
      </div>
    </main>
  );
}
