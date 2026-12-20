"use client";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { ColorMode } from "./types";

const KEY = "bu-mode"; // the visitor's own choice
const DEFAULT_KEY = "bu-mode-default"; // the admin's default, remembered for a flash-free next visit
const EVT = "bu-mode-change";

/** Runs in <head> before first paint, so the page never flashes the wrong theme. */
export const COLOR_MODE_SCRIPT = `(function(){try{var d=document.documentElement,p=localStorage.getItem("${KEY}")||localStorage.getItem("${DEFAULT_KEY}")||"system";var r=p==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):p;d.setAttribute("data-theme",r);d.setAttribute("data-mode",p)}catch(e){}})()`;

function read(): ColorMode {
  try {
    return (localStorage.getItem(KEY) || localStorage.getItem(DEFAULT_KEY) || "system") as ColorMode;
  } catch { return "system"; }
}

function apply(mode: ColorMode) {
  const dark = mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const el = document.documentElement;
  el.setAttribute("data-theme", dark ? "dark" : "light");
  el.setAttribute("data-mode", mode);
  window.dispatchEvent(new Event(EVT));
}

function subscribe(cb: () => void) {
  const mq = matchMedia("(prefers-color-scheme: dark)");
  const onSys = () => { if (read() === "system") apply("system"); cb(); };
  mq.addEventListener("change", onSys);
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => { mq.removeEventListener("change", onSys); window.removeEventListener(EVT, cb); window.removeEventListener("storage", cb); };
}

/** [chosen mode, resolved theme, setter] */
export function useColorMode(): [ColorMode, "light" | "dark", (m: ColorMode) => void] {
  const mode = useSyncExternalStore(subscribe, read, () => "system" as ColorMode);
  const resolved = useSyncExternalStore(
    subscribe,
    () => (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light"),
    () => "light" as const,
  );
  const set = useCallback((m: ColorMode) => {
    try { localStorage.setItem(KEY, m); } catch {}
    apply(m);
  }, []);
  return [mode, resolved, set];
}

/** Keeps the admin's default in sync for visitors who haven't chosen yet. */
export function useAdminDefaultMode(def: ColorMode, ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(DEFAULT_KEY, def);
      if (!localStorage.getItem(KEY)) apply(def);
    } catch {}
  }, [def, ready]);
}
