"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useColorMode } from "@/lib/colorMode";
import { canSubmit, isAdmin, publishesDirectly, ROLE_LABEL } from "@/lib/permissions";
import type { DemoIdentity } from "@/lib/store";
import type { ColorMode } from "@/lib/types";
import { useApp } from "./AppProvider";
import { Avatar } from "./ui/Avatar";
import { useDialog } from "./ui/Dialog";

export function Logo({ size = 34 }: { size?: number }) {
  const { settings } = useApp();
  if (!settings.logo_url) return null;
  return <img className="logo-img" src={settings.logo_url} alt="" width={size} height={size} />;
}

const IDENTITIES: { id: DemoIdentity; label: string }[] = [
  { id: "guest", label: "Guest" },
  { id: "member", label: "Member" },
  { id: "contributor", label: "Contributor" },
  { id: "admin", label: "Admin" },
];

function DemoBar() {
  const { store, refresh, setModal } = useApp();
  const [id, setId] = useState<DemoIdentity>("admin");
  const dialog = useDialog();
  useEffect(() => setId(store.getDemoIdentity?.() ?? "guest"), [store]);
  return (
    <div className="demobar">
      <span><b>Demo mode</b> · saved in this browser only. View as</span>
      <div className="seg">
        {IDENTITIES.map((x) => (
          <button key={x.id} className={id === x.id ? "on" : ""} onClick={async () => {
            store.setDemoIdentity?.(x.id); setId(x.id); setModal(null); await refresh();
          }}>{x.label}</button>
        ))}
      </div>
      <button className="linkish" onClick={async () => {
        if (!(await dialog({ title: "Reset demo data?", message: "Everything goes back to the sample calendar. Your demo changes will be lost.", confirm: "Reset", danger: true }))) return;
        store.resetDemo?.(); setId(store.getDemoIdentity?.() ?? "admin"); await refresh();
      }}>Reset</button>
    </div>
  );
}

/** Closes a popover on outside click or Escape. */
function usePop() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  return { open, setOpen, ref };
}

export const MODE_ICON: Record<ColorMode | "light" | "dark", ReactNode> = {
  light: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  ),
  dark: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
    </svg>
  ),
  system: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" />
    </svg>
  ),
};

export function ModePicker() {
  const [mode, , setMode] = useColorMode();
  return (
    <div className="modes" role="radiogroup" aria-label="Appearance">
      {(["light", "dark", "system"] as const).map((m) => (
        <button key={m} role="radio" aria-checked={mode === m} className={mode === m ? "on" : ""} onClick={() => setMode(m)}>
          {MODE_ICON[m]}{m === "system" ? "Auto" : m[0].toUpperCase() + m.slice(1)}
        </button>
      ))}
    </div>
  );
}

function ThemeButton() {
  const [mode, resolved] = useColorMode();
  const { open, setOpen, ref } = usePop();
  return (
    <div className="pop" ref={ref}>
      <button className="round" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Appearance: ${mode}`} title="Light, dark or automatic">
        {MODE_ICON[resolved]}
      </button>
      {open && (
        <div className="pop-menu" style={{ minWidth: 250 }}>
          <div className="pop-label">Appearance</div>
          <ModePicker />
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { me, store, refresh, setModal } = useApp();
  const { open, setOpen, ref } = usePop();
  if (!me) return null;
  const name = me.display_name ?? me.username;
  const admin = isAdmin(me);
  return (
    <div className="pop" ref={ref}>
      <button className="avbtn" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Your account">
        <Avatar src={me.avatar_url} name={name} size={40} />
      </button>
      {open && (
        <div className="pop-menu">
          <div className="pop-who">
            <Avatar src={me.avatar_url} name={name} size={36} />
            <div><b>{name}</b><span className={`rolepill role-${me.role}`}>{ROLE_LABEL[me.role]}</span></div>
          </div>
          <hr />
          <button onClick={() => { setOpen(false); setModal({ kind: "profile" }); }}>🎂 My profile & birthday</button>
          <Link href="/dashboard" onClick={() => setOpen(false)}>🗂️ {admin ? "Dashboard" : "My events & submissions"}</Link>
          {admin && <Link href="/dashboard?tab=settings" onClick={() => setOpen(false)}>🎨 Customize the site</Link>}
          <hr />
          <div className="pop-label">Appearance</div>
          <ModePicker />
          <hr />
          <button onClick={async () => { setOpen(false); await store.signOut(); await refresh(); }}>↩ Log out</button>
        </div>
      )}
    </div>
  );
}

export function Header() {
  const { me, settings, store, events, refresh, filters, setFilters, setModal, today } = useApp();
  const path = usePathname();
  const pending = isAdmin(me) ? events.filter((e) => e.status === "pending").length : 0;
  const onCal = path === "/";
  return (
    <>
      {store.mode === "demo" && <DemoBar />}
      <header className="hdr">
        <Link href="/" className="wordmark x" aria-label={`${settings.title} home`}>
          <Logo />
          <span>{settings.short_name || settings.title}</span>
        </Link>
        <nav className="hnav" aria-label="Main">
          <Link href="/" className={onCal ? "on" : ""}>Calendar</Link>
          {me && (
            <Link href="/dashboard" className={path?.startsWith("/dashboard") ? "on" : ""}>
              Dashboard{pending > 0 && <span className="badge">{pending}</span>}
            </Link>
          )}
        </nav>
        <div className="hright">
          {onCal && (
            <label className="hsearch">
              <span className="sr">Search events</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <input type="search" placeholder="Search events" value={filters.search} onChange={(e) => setFilters({ search: e.target.value })} />
            </label>
          )}
          <ThemeButton />
          {canSubmit(me, settings) && (
            <button className="btn btn-acc hide-sm" onClick={() => setModal({ kind: "form", date: today })}>
              {publishesDirectly(me, settings) ? "+ Add event" : "Suggest an event"}
            </button>
          )}
          {me ? <UserMenu /> : (
            <button className="btn btn-discord" onClick={async () => { await store.signIn(); await refresh(); }}>
              <DiscordMark /> <span className="hide-sm">Log in with Discord</span><span className="sr">Log in</span>
            </button>
          )}
        </div>
      </header>
    </>
  );
}

export function DiscordMark() {
  return (
    <svg width="18" height="14" viewBox="0 0 71 55" fill="currentColor" aria-hidden>
      <path d="M60.1 4.9A58.5 58.5 0 0 0 45.6.4a40 40 0 0 0-1.9 3.8 54 54 0 0 0-16.2 0A40 40 0 0 0 25.6.4 58.4 58.4 0 0 0 11 4.9C1.6 18.7-.9 32.1.3 45.4a58.9 58.9 0 0 0 18 9.1 43 43 0 0 0 3.8-6.2 38 38 0 0 1-6-2.9l1.5-1.1a42 42 0 0 0 36 0l1.5 1.1a38 38 0 0 1-6 2.9 43 43 0 0 0 3.8 6.2 58.7 58.7 0 0 0 18-9.1c1.5-15.4-2.5-28.7-10.8-40.5ZM23.7 37.3c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.3 6.4 7.2c0 4-2.8 7.2-6.4 7.2Zm23.6 0c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.3 6.4 7.2c0 4-2.8 7.2-6.4 7.2Z" />
    </svg>
  );
}
