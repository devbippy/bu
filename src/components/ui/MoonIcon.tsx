import type { MoonPhase } from "@/lib/moon";

export function MoonIcon({ phase, size = 28 }: { phase: MoonPhase; size?: number }) {
  const lit = "#f6e7b0", dark = "#2a2f45";
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <radialGradient id={`mg-${phase}`} cx=".4" cy=".35" r=".7">
          <stop offset="0" stopColor="#fffbe6" />
          <stop offset="1" stopColor={lit} />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="18" fill={phase === "new" ? dark : `url(#mg-${phase})`} stroke="#00000022" />
      {phase === "first" && <path d="M20 2 A18 18 0 0 0 20 38 Z" fill={dark} />}
      {phase === "last" && <path d="M20 2 A18 18 0 0 1 20 38 Z" fill={dark} />}
      {phase !== "new" && <g fill="#00000014"><circle cx="14" cy="15" r="3" /><circle cx="25" cy="25" r="4" /><circle cx="24" cy="12" r="2" /></g>}
    </svg>
  );
}
