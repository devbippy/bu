import type { MonthSetting, Settings, ThemeName } from "./types";

export interface Theme {
  label: string;
  primary?: string;
  accent?: string;
  background?: string;
  /** frame stripe for the poster border */
  frame?: string;
  decorations: string[];
}

export const THEMES: Record<ThemeName, Theme> = {
  classic: { label: "Classic wall calendar", decorations: [] },
  sapphic: {
    label: "Sapphic sunset",
    primary: "#a30262", accent: "#d52d00", background: "#fff3ee",
    frame: "linear-gradient(90deg,#d52d00,#ff9a56,#ffffff,#d362a4,#a30262)",
    decorations: ["🧡", "🤍", "💗"],
  },
  christmas: {
    label: "Christmas (Paskong Pinoy)",
    primary: "#0f6b37", accent: "#c8102e", background: "#f1f7f2",
    frame: "repeating-linear-gradient(45deg,#c8102e 0 14px,#ffffff 14px 28px)",
    decorations: ["⭐", "🎄", "❄️", "🎁", "🔔"],
  },
  halloween: {
    label: "Halloween / Undas",
    primary: "#3b1d6e", accent: "#f97316", background: "#f7f1ea",
    frame: "repeating-linear-gradient(90deg,#1c1917 0 18px,#f97316 18px 36px)",
    decorations: ["🎃", "🦇", "👻", "🕯️"],
  },
  valentines: {
    label: "Valentine's",
    primary: "#b0124f", accent: "#ff2e63", background: "#fff1f5",
    frame: "repeating-linear-gradient(90deg,#ff2e63 0 16px,#ffc2d4 16px 32px)",
    decorations: ["💌", "💗", "🌹", "💕"],
  },
  pride: {
    label: "Pride",
    primary: "#5b21b6", accent: "#e40303", background: "#faf7ff",
    frame: "linear-gradient(90deg,#e40303,#ff8c00,#ffed00,#008026,#004dff,#750787)",
    decorations: ["🏳️‍🌈", "🏳️‍⚧️", "💜"],
  },
};

const SEASONAL: Record<number, ThemeName> = { 2: "valentines", 6: "pride", 10: "halloween", 12: "christmas" };

export function themeFor(month: number, settings: Settings, ms?: MonthSetting): ThemeName {
  if (ms?.theme) return ms.theme;
  if (settings.auto_seasonal_themes && SEASONAL[month]) return SEASONAL[month];
  return settings.theme;
}

export function themeVars(name: ThemeName, settings: Settings): Record<string, string> {
  const t = THEMES[name];
  const primary = name === "classic" ? settings.primary_color : t.primary ?? settings.primary_color;
  const accent = name === "classic" ? settings.accent_color : t.accent ?? settings.accent_color;
  return {
    "--primary": primary,
    "--accent": accent,
    "--bg": name === "classic" ? settings.background_color : t.background ?? settings.background_color,
    "--frame": t.frame ?? primary,
  };
}
