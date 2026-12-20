"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { isAdmin, ROLE_LABEL } from "@/lib/permissions";
import type { DemoIdentity } from "@/lib/store";
import { useApp } from "./AppProvider";
import { Avatar } from "./ui/Avatar";
import { useDialog } from "./ui/Dialog";

export function Logo({ size = 44 }: { size?: number }) {
  const { settings } = useApp();
  if (settings.logo_url) return <img className="logo-img" src={settings.logo_url} alt="" width={size} height={size} />;
  return (
    <span className="logo" style={{ width: size, height: size }} aria-hidden>
      <span>BU</span>
    </span>
  );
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
      <span><b>Demo mode</b> · changes are saved in this browser only. Try it as:</span>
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
      }}>Reset demo data</button>
    </div>
  );
}

function UserMenu() {
  const { me, store, refresh, setModal } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  if (!me) return null;
  const name = me.display_name ?? me.username;
  return (
    <div className="usermenu" ref={ref}>
      <button className="usermenu-btn" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Avatar src={me.avatar_url} name={name} size={32} />
        <span className="hide-sm">{name}</span>
        <span className={`rolepill role-${me.role}`}>{ROLE_LABEL[me.role]}</span>
      </button>
      {open && (
        <div className="usermenu-pop">
          <button onClick={() => { setOpen(false); setModal({ kind: "profile" }); }}>🎂 My profile & birthday</button>
          <Link href="/dashboard" onClick={() => setOpen(false)}>🗂️ {isAdmin(me) ? "Management dashboard" : "My events & submissions"}</Link>
          <button onClick={async () => { setOpen(false); await store.signOut(); await refresh(); }}>↩ Log out</button>
        </div>
      )}
    </div>
  );
}

export function Header() {
  const { me, settings, store, events, refresh } = useApp();
  const path = usePathname();
  const pending = isAdmin(me) ? events.filter((e) => e.status === "pending").length : 0;
  return (
    <>
      {store.mode === "demo" && <DemoBar />}
      <header className="topbar">
        <Link href="/" className="brand">
          <Logo />
          <span className="brand-text">
            <b>{settings.title}</b>
            <span>{settings.subtitle}</span>
          </span>
        </Link>
        <nav className="topnav">
          <Link href="/" className={path === "/" ? "on" : ""}>Calendar</Link>
          {me && (
            <Link href="/dashboard" className={path?.startsWith("/dashboard") ? "on" : ""}>
              Dashboard {pending > 0 && <span className="badge">{pending}</span>}
            </Link>
          )}
        </nav>
        <div className="topbar-right">
          {me ? <UserMenu /> : (
            <button className="btn btn-discord" onClick={async () => { await store.signIn(); await refresh(); }}>
              <DiscordMark /> Log in with Discord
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
