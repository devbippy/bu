"use client";
import { useEffect, useState } from "react";
import type { Category } from "@/lib/types";
import { useApp } from "../AppProvider";
import { useDialog } from "../ui/Dialog";

export function CategoriesTab() {
  const { categories, store, run, events } = useApp();
  const dialog = useDialog();
  const [rows, setRows] = useState<Category[]>(categories);
  const [draft, setDraft] = useState({ name: "", emoji: "✨", color: "#ff4f9a" });
  useEffect(() => setRows(categories), [categories]);
  const update = (id: string, p: Partial<Category>) => setRows((r) => r.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const dirty = (c: Category) => JSON.stringify(c) !== JSON.stringify(categories.find((x) => x.id === c.id));

  return (
    <>
      <h1>Event types</h1>
      <p className="dash-sub">Categories members pick when adding events. Each gets its own color on the calendar.</p>
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>Emoji</th><th>Name</th><th>Color</th><th>Order</th><th>Events</th><th /></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td style={{ width: 70 }}><input value={c.emoji} maxLength={4} onChange={(e) => update(c.id, { emoji: e.target.value })} style={{ textAlign: "center" }} /></td>
                <td><input value={c.name} onChange={(e) => update(c.id, { name: e.target.value })} /></td>
                <td><div className="row gap-s"><input type="color" value={c.color} onChange={(e) => update(c.id, { color: e.target.value })} /><span className="tag" style={{ ["--c" as string]: c.color }}>{c.emoji} {c.name}</span></div></td>
                <td style={{ width: 80 }}><input type="number" value={c.sort_order} onChange={(e) => update(c.id, { sort_order: Number(e.target.value) })} /></td>
                <td className="muted">{events.filter((e) => e.category_id === c.id).length}</td>
                <td>
                  <div className="actions">
                    <button className="btn btn-small" disabled={!dirty(c)} onClick={() => run(() => store.saveCategory(c), "Saved.")}>Save</button>
                    <button className="btn btn-small btn-bad-outline" onClick={async () => { if (await dialog({ title: `Delete "${c.name}"?`, message: "Its events stay on the calendar without a type.", confirm: "Delete", danger: true })) run(() => store.deleteCategory(c.id), "Deleted."); }}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            <tr>
              <td><input value={draft.emoji} maxLength={4} onChange={(e) => setDraft({ ...draft, emoji: e.target.value })} style={{ textAlign: "center" }} /></td>
              <td><input placeholder="New type, e.g. Book Club" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></td>
              <td><input type="color" value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value })} /></td>
              <td colSpan={2} />
              <td className="actions">
                <button className="btn btn-small" disabled={!draft.name.trim()} onClick={async () => {
                  await run(() => store.saveCategory({ ...draft, name: draft.name.trim(), sort_order: (categories.at(-1)?.sort_order ?? 0) + 1 }), "Event type added.");
                  setDraft({ name: "", emoji: "✨", color: "#ff4f9a" });
                }}>+ Add</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="fine" style={{ marginTop: 10 }}>Tip: a type with “Birthday” in its name is used for the Birthday corner and member birthdays.</p>
    </>
  );
}
