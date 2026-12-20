// Self-contained SVG artwork used as demo images and fallbacks, so the
// calendar looks complete without any external image hosting.

const enc = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export function coverArt(emoji: string, from: string, to: string, label = ""): string {
  return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>
<pattern id="p" width="40" height="40" patternUnits="userSpaceOnUse"><circle cx="20" cy="20" r="2" fill="#fff" opacity=".18"/></pattern></defs>
<rect width="800" height="450" fill="url(#g)"/><rect width="800" height="450" fill="url(#p)"/>
<text x="400" y="${label ? 240 : 275}" font-size="170" text-anchor="middle">${emoji}</text>
${label ? `<text x="400" y="360" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="44" fill="#fff" text-anchor="middle" opacity=".95">${label}</text>` : ""}
</svg>`);
}

/** The classic "hills and clouds" poster image from printed wall calendars. */
export type LandscapeVariant = "day" | "sunset" | "night" | "snow" | "rose" | "rainbow";

export function landscapeArt(variant: LandscapeVariant = "day"): string {
  const sky = {
    day: ["#bfe6ff", "#f2fbff"], sunset: ["#ff9a56", "#ffd8c2"], night: ["#141b4d", "#4a3d8f"], snow: ["#cfe3f5", "#f7fbff"],
    rose: ["#ffc2d9", "#fff0f5"], rainbow: ["#d7c6ff", "#fff3e6"],
  }[variant];
  const hills = {
    day: ["#8aa60a", "#c7df7d", "#6f8f05"], sunset: ["#a30262", "#d362a4", "#7a0249"],
    night: ["#23305f", "#3d4d8a", "#18224a"], snow: ["#ffffff", "#e8f0f8", "#f4f8fc"],
    rose: ["#e0457b", "#f59fbf", "#b8235a"], rainbow: ["#7b4fd6", "#b597f0", "#5a2fb5"],
  }[variant];
  const extra =
    variant === "night"
      ? Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 97) % 1200}" cy="${(i * 53) % 260}" r="${1 + (i % 3)}" fill="#fff" opacity=".8"/>`).join("") +
        `<circle cx="980" cy="110" r="46" fill="#fff6d5"/>`
      : variant === "rainbow"
        ? `<g fill="none" stroke-width="26" opacity=".85">${["#e40303", "#ff8c00", "#ffed00", "#008026", "#24408e", "#732982"].map((c, i) => `<path d="M${180 + i * 26} 470 A ${420 - i * 26} ${330 - i * 26} 0 0 1 ${1020 - i * 26} 470" stroke="${c}"/>`).join("")}</g>`
      : variant === "rose"
        ? Array.from({ length: 18 }, (_, i) => `<path transform="translate(${(i * 173) % 1180 + 10} ${(i * 71) % 300 + 30}) scale(${0.6 + (i % 4) * 0.25})" d="M0 6 C0 -2 10 -2 10 6 C10 -2 20 -2 20 6 C20 14 10 20 10 24 C10 20 0 14 0 6Z" fill="#fff" opacity="${0.45 + (i % 3) * 0.15}"/>`).join("")
      : variant === "sunset"
        ? `<circle cx="600" cy="420" r="120" fill="#fff1b8" opacity=".9"/>`
        : `<g fill="#fff"><ellipse cx="220" cy="130" rx="90" ry="38"/><ellipse cx="270" cy="105" rx="60" ry="45"/><ellipse cx="640" cy="110" rx="120" ry="48"/><ellipse cx="700" cy="78" rx="70" ry="55"/><ellipse cx="1030" cy="160" rx="70" ry="28"/></g>`;
  return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 560" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>
<rect width="1200" height="560" fill="url(#s)"/>${extra}
<path d="M0 420 C 200 330, 380 360, 520 420 S 900 470, 1200 380 L1200 560 L0 560Z" fill="${hills[1]}"/>
<path d="M0 380 C 120 360, 180 420, 300 470 S 700 450, 900 500 S 1100 420, 1200 440 L1200 560 L0 560Z" fill="${hills[0]}"/>
<path d="M0 520 C 300 480, 600 540, 1200 500 L1200 560 L0 560Z" fill="${hills[2]}" opacity=".6"/>
</svg>`);
}

export function avatarArt(name: string, color: string): string {
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="${color}"/>
<text x="32" y="41" font-family="Arial,sans-serif" font-weight="700" font-size="24" fill="#fff" text-anchor="middle">${initials}</text></svg>`);
}
