"use client";
import { useRef, useState } from "react";
import { Markdown } from "./Markdown";

const TOOLS: { label: string; title: string; wrap: [string, string]; block?: boolean }[] = [
  { label: "B", title: "Bold", wrap: ["**", "**"] },
  { label: "I", title: "Italic", wrap: ["*", "*"] },
  { label: "S", title: "Strikethrough", wrap: ["~~", "~~"] },
  { label: "H", title: "Heading", wrap: ["### ", ""], block: true },
  { label: "•", title: "Bulleted list", wrap: ["- ", ""], block: true },
  { label: "❝", title: "Quote", wrap: ["> ", ""], block: true },
  { label: "🔗", title: "Link", wrap: ["[", "](https://)"] },
];

export function MarkdownEditor({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);

  function apply(t: (typeof TOOLS)[number]) {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    let start = s;
    if (t.block) start = value.lastIndexOf("\n", s - 1) + 1;
    const selected = value.slice(t.block ? start : s, e);
    const next = value.slice(0, t.block ? start : s) + t.wrap[0] + selected + t.wrap[1] + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const caret = (t.block ? start : s) + t.wrap[0].length + selected.length;
      el.setSelectionRange(caret, caret);
    });
  }

  return (
    <div className="mdedit">
      <div className="mdedit-bar">
        {TOOLS.map((t) => (
          <button key={t.title} type="button" title={t.title} disabled={preview} onClick={() => apply(t)}>{t.label}</button>
        ))}
        <span className="spacer" />
        <button type="button" className={!preview ? "on" : ""} onClick={() => setPreview(false)}>Write</button>
        <button type="button" className={preview ? "on" : ""} onClick={() => setPreview(true)}>Preview</button>
      </div>
      {preview ? (
        <div className="mdedit-preview">{value.trim() ? <Markdown>{value}</Markdown> : <span className="muted">Nothing to preview yet.</span>}</div>
      ) : (
        <textarea ref={ref} rows={6} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}
