"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export interface DialogOptions {
  title: string;
  message?: string;
  confirm?: string;
  cancel?: string;
  danger?: boolean;
  /** ask for text (e.g. a reason); resolves to the text, or null on cancel */
  input?: { label?: string; placeholder?: string; optional?: boolean };
  /** several buttons; resolves to the chosen value, or null on cancel */
  choices?: { value: string; label: string; danger?: boolean }[];
}

type Result = boolean | string | null;
type Ask = {
  (o: DialogOptions & { input: NonNullable<DialogOptions["input"]> }): Promise<string | null>;
  (o: DialogOptions & { choices: NonNullable<DialogOptions["choices"]> }): Promise<string | null>;
  (o: DialogOptions): Promise<boolean>;
};

const Ctx = createContext<Ask | null>(null);

/** In-app replacement for window.confirm / window.prompt. */
export function useDialog(): Ask {
  const c = useContext(Ctx);
  if (!c) throw new Error("useDialog outside DialogProvider");
  return c;
}

export function DialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ o: DialogOptions; resolve: (r: Result) => void } | null>(null);
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const okRef = useRef<HTMLButtonElement>(null);

  const ask = useCallback(
    (o: DialogOptions) =>
      new Promise<Result>((resolve) => {
        setText("");
        setState({ o, resolve });
      }),
    [],
  ) as Ask;

  const close = useCallback((r: Result) => {
    setState((s) => { s?.resolve(r); return null; });
  }, []);

  useEffect(() => {
    if (!state) return;
    (state.o.input ? inputRef.current : okRef.current)?.focus();
    // capture phase + stop, so Escape closes only this dialog, not the modal underneath
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopImmediatePropagation(); close(state.o.input || state.o.choices ? null : false); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [state, close]);

  const o = state?.o;
  const cancelValue = o && (o.input || o.choices) ? null : false;
  const canSubmit = !o?.input || o.input.optional || text.trim().length > 0;

  return (
    <Ctx.Provider value={ask}>
      {children}
      {o && (
        <div className="overlay dlg-overlay" onMouseDown={(e) => e.target === e.currentTarget && close(cancelValue)}>
          <form
            className="dlg" role="alertdialog" aria-modal="true" aria-label={o.title}
            onSubmit={(e) => { e.preventDefault(); if (!o.choices && canSubmit) close(o.input ? text.trim() : true); }}
          >
            <h2>{o.title}</h2>
            {o.message && <p>{o.message}</p>}
            {o.input && (
              <label className="field">
                {o.input.label && <span className="label">{o.input.label}</span>}
                <textarea ref={inputRef} rows={3} value={text} placeholder={o.input.placeholder} onChange={(e) => setText(e.target.value)} />
              </label>
            )}
            <div className="dlg-actions">
              <button type="button" className="btn btn-light" onClick={() => close(cancelValue)}>{o.cancel ?? "Cancel"}</button>
              {o.choices ? (
                o.choices.map((c, i) => (
                  <button key={c.value} ref={i === 0 ? okRef : undefined} type="button" className={`btn ${c.danger ? "btn-bad" : ""}`} onClick={() => close(c.value)}>{c.label}</button>
                ))
              ) : (
                <button ref={okRef} type="submit" className={`btn ${o.danger ? "btn-bad" : ""}`} disabled={!canSubmit}>{o.confirm ?? "OK"}</button>
              )}
            </div>
          </form>
        </div>
      )}
    </Ctx.Provider>
  );
}
