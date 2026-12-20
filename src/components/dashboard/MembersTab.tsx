"use client";
import { useCallback, useEffect, useState } from "react";
import { ROLE_LABEL } from "@/lib/permissions";
import type { Profile, Role } from "@/lib/types";
import { useApp } from "../AppProvider";
import { Avatar } from "../ui/Avatar";
import { useDialog } from "../ui/Dialog";

export function MembersTab() {
  const { store, run, me, serverRoles, events } = useApp();
  const dialog = useDialog();
  const [members, setMembers] = useState<Profile[]>([]);
  const [q, setQ] = useState("");
  const [roleDraft, setRoleDraft] = useState({ id: "", name: "", color: "#5865f2" });
  const load = useCallback(async () => { try { setMembers(await store.listMembers()); } catch { /* not admin */ } }, [store]);
  useEffect(() => { load(); }, [load]);
  const list = members.filter((m) => !q || `${m.display_name} ${m.username}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <h1>Members & roles</h1>
      <p className="dash-sub">Choose who can add events. Members log in with Discord, and their calendar role is managed here.</p>

      <div className="section">
        <h2>Permission levels</h2>
        <div className="stats" style={{ marginBottom: 0 }}>
          <div className="stat"><b>{members.filter((m) => m.role === "member").length}</b><span><b>Members:</b> view, RSVP, vote, add memories{" "}and suggest events for review</span></div>
          <div className="stat"><b>{members.filter((m) => m.role === "contributor").length}</b><span><b>Contributors:</b> add events and edit their own</span></div>
          <div className="stat"><b>{members.filter((m) => m.role === "admin").length}</b><span><b>Admins / mods:</b> approve, edit and delete everything, manage the calendar</span></div>
        </div>
      </div>

      <div className="filters-row"><input type="search" placeholder="Search members…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="table-wrap" style={{ marginBottom: 20 }}>
        <table className="tbl">
          <thead><tr><th>Member</th><th className="hide-sm-col">Discord roles</th><th className="hide-sm-col">Events added</th><th>Calendar role</th></tr></thead>
          <tbody>
            {list.map((m) => (
              <tr key={m.id}>
                <td><div className="row gap-s"><Avatar src={m.avatar_url} name={m.display_name ?? m.username} size={30} /><div><b>{m.display_name ?? m.username}</b><div className="fine">@{m.username}</div></div></div></td>
                <td className="small hide-sm-col">{m.discord_roles.map((r) => serverRoles.find((x) => x.id === r)?.name).filter(Boolean).join(", ") || <span className="muted">—</span>}</td>
                <td className="muted hide-sm-col">{events.filter((e) => e.created_by === m.id).length}</td>
                <td>
                  <select value={m.role} disabled={m.id === me?.id} title={m.id === me?.id ? "You can't change your own role" : ""}
                    onChange={(e) => run(() => store.setMemberRole(m.id, e.target.value as Role), `${m.display_name ?? m.username} is now ${ROLE_LABEL[e.target.value as Role]}.`).then(load)}>
                    {(["member", "contributor", "admin"] as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="section">
        <div className="row gap wrap"><h2 style={{ flex: 1, margin: 0 }}>Discord server roles</h2>
          <button className="btn btn-small btn-light" onClick={() => run(() => store.syncServerRoles(), "Roles synced from Discord.")}>↻ Sync from Discord</button>
        </div>
        <p className="muted small">Used for role-only events (e.g. a Mods&apos; meeting only @Mods can see). Members&apos; Discord roles update each time they log in.</p>
        <div className="rolepick" style={{ marginBottom: 12 }}>
          {serverRoles.map((r) => (
            <button key={r.id} className="on" style={{ ["--c" as string]: r.color ?? "#5865f2" }} title="Remove"
              onClick={async () => { if (await dialog({ title: `Remove @${r.name}?`, message: "Role-only events using it stay hidden from everyone but admins.", confirm: "Remove", danger: true })) run(() => store.deleteServerRole(r.id)); }}>@{r.name} ×</button>
          ))}
        </div>
        <div className="row gap-s wrap">
          <input style={{ width: 200 }} placeholder="Discord role ID" value={roleDraft.id} onChange={(e) => setRoleDraft({ ...roleDraft, id: e.target.value.trim() })} />
          <input style={{ width: 180 }} placeholder="Role name" value={roleDraft.name} onChange={(e) => setRoleDraft({ ...roleDraft, name: e.target.value })} />
          <input type="color" value={roleDraft.color} onChange={(e) => setRoleDraft({ ...roleDraft, color: e.target.value })} />
          <button className="btn btn-small" disabled={!roleDraft.id || !roleDraft.name} onClick={async () => {
            await run(() => store.saveServerRole(roleDraft), "Role added.");
            setRoleDraft({ id: "", name: "", color: "#5865f2" });
          }}>Add role manually</button>
        </div>
      </div>
    </>
  );
}
