// Moon phases using Jean Meeus, "Astronomical Algorithms", ch. 49
// (main periodic terms; accurate to within a couple of minutes).
import { dateInTz } from "./dates";

export type MoonPhase = "new" | "first" | "full" | "last";
export const PHASE_LABEL: Record<MoonPhase, string> = {
  new: "New Moon", first: "First Quarter", full: "Full Moon", last: "Last Quarter",
};

const rad = (d: number) => (d * Math.PI) / 180;

function phaseJDE(k: number): number {
  const T = k / 1236.85;
  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.00000015 * T ** 3 + 0.00000000073 * T ** 4;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const M = rad(2.5534 + 29.1053567 * k - 0.0000014 * T * T - 0.00000011 * T ** 3);
  const Mp = rad(201.5643 + 385.81693528 * k + 0.0107582 * T * T + 0.00001238 * T ** 3 - 0.000000058 * T ** 4);
  const F = rad(160.7108 + 390.67050284 * k - 0.0016118 * T * T - 0.00000227 * T ** 3 + 0.000000011 * T ** 4);
  const O = rad(124.7746 - 1.56375588 * k + 0.0020672 * T * T + 0.00000215 * T ** 3);
  const frac = Math.round((k - Math.floor(k)) * 4) % 4;
  const s = Math.sin;
  if (frac === 0 || frac === 2) {
    const n = frac === 0;
    jde +=
      (n ? -0.4072 : -0.40614) * s(Mp) +
      (n ? 0.17241 : 0.17302) * E * s(M) +
      (n ? 0.01608 : 0.01614) * s(2 * Mp) +
      (n ? 0.01039 : 0.01043) * s(2 * F) +
      (n ? 0.00739 : 0.00734) * E * s(Mp - M) -
      (n ? 0.00514 : 0.00515) * E * s(Mp + M) +
      (n ? 0.00208 : 0.00209) * E * E * s(2 * M) -
      0.00111 * s(Mp - 2 * F) -
      0.00057 * s(Mp + 2 * F) +
      0.00056 * E * s(2 * Mp + M) -
      0.00042 * s(3 * Mp) +
      0.00042 * E * s(M + 2 * F) +
      0.00038 * E * s(M - 2 * F) -
      0.00024 * E * s(2 * Mp - M) -
      0.00017 * s(O);
  } else {
    jde +=
      -0.62801 * s(Mp) +
      0.17172 * E * s(M) -
      0.01183 * E * s(Mp + M) +
      0.00862 * s(2 * Mp) +
      0.00804 * s(2 * F) +
      0.00454 * E * s(Mp - M) +
      0.00204 * E * E * s(2 * M) -
      0.0018 * s(Mp - 2 * F) -
      0.0007 * s(Mp + 2 * F) -
      0.0004 * s(3 * Mp) -
      0.00034 * E * s(2 * Mp - M) +
      0.00032 * E * s(M + 2 * F) +
      0.00032 * E * s(M - 2 * F) -
      0.00028 * E * E * s(Mp + 2 * M);
    const c = Math.cos;
    const W = 0.00306 - 0.00038 * E * c(M) + 0.00026 * c(Mp) - 0.00002 * c(Mp - M) + 0.00002 * c(Mp + M) + 0.00002 * c(2 * F);
    jde += frac === 1 ? W : -W;
  }
  return jde;
}

export interface MoonEvent {
  phase: MoonPhase;
  date: string;
  time: string; // HH:MM local
  instant: Date;
}

const PHASES: MoonPhase[] = ["new", "first", "full", "last"];

export function moonPhasesForMonth(y: number, m: number, tz = "Asia/Manila"): MoonEvent[] {
  const approxK = Math.floor((y + (m - 1) / 12 - 2000) * 12.3685);
  const out: MoonEvent[] = [];
  for (let k = approxK - 2; k <= approxK + 2; k++) {
    for (let q = 0; q < 4; q++) {
      const jde = phaseJDE(k + q / 4);
      const instant = new Date((jde - 2440587.5) * 86400000 - 69000); // TT → UT (ΔT ≈ 69 s)
      const date = dateInTz(instant, tz);
      const [yy, mm] = date.split("-").map(Number);
      if (yy !== y || mm !== m) continue;
      const time = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(instant);
      out.push({ phase: PHASES[q], date, time, instant });
    }
  }
  return out.sort((a, b) => a.instant.getTime() - b.instant.getTime());
}
