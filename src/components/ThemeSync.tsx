"use client";
import { usePathname } from "next/navigation";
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
  const path = usePathname();
  useEffect(() => {
    if (!ready) return;
    // Only change attributes: Next.js owns these <link> tags and removes them itself on
    // navigation, so removing or adding our own here breaks page switching.
    document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]').forEach((l) => {
      if (!l.dataset.orig) l.dataset.orig = l.getAttribute("href") ?? "";
      const href = icon || l.dataset.orig;
      if (l.getAttribute("href") !== href) l.setAttribute("href", href);
      if (icon) l.removeAttribute("type"); else if (l.dataset.orig.includes(".svg")) l.setAttribute("type", "image/svg+xml");
    });
  }, [icon, ready, path]);
  return null;
}
