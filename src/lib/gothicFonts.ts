/**
 * Gothic fonts for Pro posts (2026-11-30). Loaded only when a post uses one (one small Google Fonts sheet per family),
 * so free pages download nothing extra.
 */
export const GOTHIC_FONTS = [
  { key: "UnifrakturMaguntia", label: "Fraktur", css: "'UnifrakturMaguntia', serif", g: "UnifrakturMaguntia" },
  { key: "UnifrakturCook", label: "Fraktur negrita", css: "'UnifrakturCook', serif", g: "UnifrakturCook:wght@700" },
  { key: "Pirata One", label: "Pirata", css: "'Pirata One', serif", g: "Pirata+One" },
  { key: "Grenze Gotisch", label: "Grenze Gotisch", css: "'Grenze Gotisch', serif", g: "Grenze+Gotisch:wght@400;700" },
  { key: "New Rocker", label: "New Rocker", css: "'New Rocker', serif", g: "New+Rocker" },
  { key: "Metal Mania", label: "Metal Mania", css: "'Metal Mania', serif", g: "Metal+Mania" },
  { key: "MedievalSharp", label: "Medieval", css: "'MedievalSharp', serif", g: "MedievalSharp" },
  { key: "Jacquard 12", label: "Jacquard", css: "'Jacquard 12', serif", g: "Jacquard+12" },
] as const;

export const isGothic = (font: string | undefined) => !!font && GOTHIC_FONTS.some(f => f.key === font);
export const gothicCss = (font: string) => GOTHIC_FONTS.find(f => f.key === font)?.css;

const loaded = new Set<string>();
/** Adds the font's stylesheet once (only gothic fonts; the rest are already loaded by the app). */
export function ensureFont(font: string) {
  if (typeof document === "undefined" || loaded.has(font)) return;
  const f = GOTHIC_FONTS.find(x => x.key === font);
  if (!f) return;
  loaded.add(font);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${f.g}&display=swap`;
  document.head.appendChild(link);
}

/** Any Google font by its css2 spec (blinkie fonts). Once per page. */
export function ensureGoogleFont(spec: string) {
  if (typeof document === "undefined" || loaded.has(spec)) return;
  loaded.add(spec);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${spec}&display=swap`;
  document.head.appendChild(link);
}
