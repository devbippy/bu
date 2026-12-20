import type { MonthSetting, Settings, ThemeName } from "./types";

/**
 * Themes only change the accent colour (and a little mood), never the page
 * background, so light and dark mode always stay calm and readable.
 */
export interface Theme {
  label: string;
  /** accent for this theme; classic uses the admin's brand colour */
  accent?: string;
  /** a tiny emoji used in the theme picker and month heading */
  mark: string;
  /** decorations kept for the dashboard picker */
  decorations: string[];
}

export const THEMES: Record<ThemeName, Theme> = {
  classic: { label: "Brand colour", mark: "●", decorations: [] },
  sapphic: { label: "Sapphic sunset", accent: "#ff6a3d", mark: "🧡", decorations: ["🧡", "🤍", "💗"] },
  christmas: { label: "Paskong Pinoy", accent: "#e8434f", mark: "⭐", decorations: ["⭐", "🎄", "❄️"] },
  halloween: { label: "Undas / Halloween", accent: "#ff8a1f", mark: "🎃", decorations: ["🎃", "🦇", "👻"] },
  valentines: { label: "Valentine's", accent: "#ff4f8b", mark: "💌", decorations: ["💌", "💗", "🌹"] },
  pride: { label: "Pride", accent: "#a45cff", mark: "🏳️‍🌈", decorations: ["🏳️‍🌈", "🏳️‍⚧️", "💜"] },
};

const SEASONAL: Record<number, ThemeName> = { 2: "valentines", 6: "pride", 10: "halloween", 12: "christmas" };

export function themeFor(month: number, settings: Settings, ms?: MonthSetting): ThemeName {
  if (ms?.theme) return ms.theme;
  if (settings.auto_seasonal_themes && SEASONAL[month]) return SEASONAL[month];
  return settings.theme;
}

export function accentFor(name: ThemeName, settings: Settings): string {
  return name === "classic" ? settings.brand_color : THEMES[name].accent ?? settings.brand_color;
}

const TINT = { soft: [14, 18, 30, 40], medium: [20, 24, 40, 50], bold: [30, 34, 55, 62] } as const;

/** CSS variables for the accent + tint strength. Backgrounds come from the stylesheet. */
export function themeVars(name: ThemeName, settings: Settings): Record<string, string> {
  const acc = accentFor(name, settings);
  const [td, tl, ed, el] = TINT[settings.tint_strength] ?? TINT.medium;
  return {
    "--acc": acc,
    "--on-acc": onColor(acc),
    "--tint-d": `${td}%`,
    "--tint-l": `${tl}%`,
    "--edge-d": `${ed}%`,
    "--edge-l": `${el}%`,
  };
}

/** Dark or white text, whichever reads better on the given colour. */
export function onColor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#120a0e";
  const n = parseInt(m[1], 16);
  const lin = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  // contrast against near-black vs white
  return (L + 0.05) / 0.06 >= 1.05 / (L + 0.05) ? "#120a0e" : "#ffffff";
}

/** Suggested brand colours for the Customize panel. */
export const BRAND_PRESETS = [
  { name: "BU pink", color: "#ff4f7b" },
  { name: "Sunset", color: "#ff6a3d" },
  { name: "Lilac", color: "#a45cff" },
  { name: "Ocean", color: "#3b6cff" },
  { name: "Mint", color: "#1fbf75" },
  { name: "Gold", color: "#f2b400" },
];

/** The concept D palette, handy for event types. */
export const EVENT_PALETTE = ["#1fbf75", "#4361ff", "#ffb21e", "#ff4f7b", "#b45cff", "#ff7a45", "#18b4d4", "#e2c400", "#ff5a4f", "#8a94a6"];
