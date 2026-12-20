"use client";
import { useEffect } from "react";
import { useAdminDefaultMode } from "@/lib/colorMode";
import { parse } from "@/lib/dates";
import { themeFor, themeVars } from "@/lib/themes";
import { useApp } from "./AppProvider";

/** Applies the accent (brand colour or this month's seasonal accent) to the whole site. */
export function ThemeSync() {
  const { settings, monthSettings, today, ready } = useApp();
  useAdminDefaultMode(settings.default_mode, ready);
  const mk = today.slice(0, 7);
  const name = themeFor(parse(today).m, settings, monthSettings.find((x) => x.month_key === mk));
  const vars = themeVars(name, settings);
  const key = JSON.stringify(vars) + settings.tilt_cards;
  useEffect(() => {
    const el = document.documentElement;
    Object.entries(vars).forEach(([k, v]) => el.style.setProperty(k, v));
    el.toggleAttribute("data-flat", !settings.tilt_cards);
    el.setAttribute("data-season", name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const icon = settings.favicon_url || settings.logo_url;
  useEffect(() => {
    if (!ready) return;
    document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]').forEach((l) => l.dataset.custom || l.remove());
    let link = document.querySelector<HTMLLinkElement>('link[data-custom]');
    if (!link) { link = document.createElement("link"); link.rel = "icon"; link.dataset.custom = "1"; document.head.appendChild(link); }
    link.href = icon || "/icon.svg";
  }, [icon, ready]);
  return null;
}
