"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { useApp } from "../AppProvider";

export function ImageField({ value, onChange, folder, label = "Image", aspect = "16 / 9" }: {
  value: string | null; onChange: (v: string | null) => void; folder: string; label?: string; aspect?: string;
}) {
  const { store, toast } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");

  async function upload(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    try { onChange(await store.uploadFile(f, folder)); }
    catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }

  return (
    <div className="imagefield">
      {label && <span className="label">{label}</span>}
      {value ? (
        <div className="imagefield-preview" style={{ aspectRatio: aspect }}>
          <img src={value} alt="" />
          <button type="button" className="btn btn-small btn-light" onClick={() => onChange(null)}>Remove</button>
        </div>
      ) : (
        <div
          className="imagefield-drop" style={{ aspectRatio: aspect }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files?.[0]); }}
        >
          <button type="button" className="btn btn-small" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Uploading…" : "Upload image"}
          </button>
          <span className="muted">or drop a file here</span>
        </div>
      )}
      <div className="row gap-s">
        <input placeholder="…or paste an image URL" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button type="button" className="btn btn-small btn-light" disabled={!/^https?:\/\//.test(url)} onClick={() => { onChange(url); setUrl(""); }}>Use URL</button>
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
    </div>
  );
}
