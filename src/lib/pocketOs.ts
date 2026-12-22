/**
 * Pocket OS 2 (2026-12-17, docs/pocket-os-2): the 6 «temas» of the back. Each one changes the whole Inicio; the apps
 * inside are the same. Dock = today's pocket (its look stays in card.pocket's old keys and commentsBox). The other 5
 * keep their look in card.pocket.os[layout], short keys, so changing theme never loses what was chosen in another.
 *
 * Plans: Dock is free (its quick styles `t` and icons stay Premium, as today). The other 5 themes and everything in
 * `os` are Premium (POCKET_PREMIUM_KEYS in pocket.ts has "l" and "os"). A visit sees the owner's theme only when the
 * owner's plan has Premium (read from the database, never from the card): else Dock, and the choice stays saved.
 *
 * The color math is the prototype's (gen/look.js of the design canvas): one accent → every tone of the theme.
 */

export type PocketLayout = "dock" | "mosaico" | "kawaii" | "grilla" | "fotoblog" | "aero";
export type OsLayout = Exclude<PocketLayout, "dock">;
export const OS_LAYOUTS: readonly OsLayout[] = ["mosaico", "kawaii", "grilla", "fotoblog", "aero"];
export const LAYOUTS: readonly PocketLayout[] = ["dock", ...OS_LAYOUTS];
export const isLayout = (v: unknown): v is PocketLayout => typeof v === "string" && (LAYOUTS as readonly string[]).includes(v);
export const isOsLayout = (v: unknown): v is OsLayout => typeof v === "string" && (OS_LAYOUTS as readonly string[]).includes(v);

/** What card.pocket.os[layout] holds. Every key optional: absent = the theme's default. */
export interface OsLook {
  /** Color: one of ACC (0–11). */
  pal?: number;
  /** «Tu color»: any hex, wins over pal. */
  c?: string;
  /** Dark mode (true) / light (false). */
  dk?: boolean;
  /** Wallpaper: 0–2 the theme's own, 3 = «Tu foto» (the card's background). */
  wp?: number;
  /** Icons: shape 0–5, fill 0–5, tint 0–2. */
  sh?: number; fi?: number; ti?: number;
  /** The theme's own options (OWN[layout]), by id. */
  o?: Record<string, number>;
}

export const ACC: [string, string][] = [["Rosa", "#ff4f9a"], ["Coral", "#ff6b4a"], ["Naranja", "#ff9a1f"], ["Amarillo", "#f5c518"], ["Lima", "#8bd317"], ["Verde", "#22b573"],
  ["Turquesa", "#12b5b0"], ["Celeste", "#2f9bf6"], ["Azul", "#3d5afe"], ["Violeta", "#8b5cf6"], ["Rojo", "#e5383b"], ["Grafito", "#7c8592"]];

export const LAYOUT_META: Record<PocketLayout, { label: string; intro: string }> = {
  dock: { label: "Dock", intro: "Lo de siempre de tu pocket: widgets, redondez, barra y efectos." },
  mosaico: { label: "Mosaico", intro: "Cómo se arman los mosaicos." },
  kawaii: { label: "Kawaii", intro: "Bordes, stickers y letra de las ventanitas." },
  grilla: { label: "Grilla", intro: "Cómo se ven las líneas y los números de la grilla." },
  fotoblog: { label: "Fotoblog", intro: "Las cajas y la letra de tu página." },
  aero: { label: "Aero", intro: "El vidrio de las ventanas y la letra." },
};

/** Each theme's defaults (the prototype's DEF). */
const DEF: Record<OsLayout, { pal: number; dk: boolean; sh: number; fi: number; ti: number }> = {
  mosaico: { pal: 0, dk: true, sh: 0, fi: 1, ti: 0 },
  kawaii: { pal: 0, dk: false, sh: 0, fi: 5, ti: 0 },
  grilla: { pal: 10, dk: true, sh: 0, fi: 2, ti: 1 },
  fotoblog: { pal: 8, dk: false, sh: 1, fi: 1, ti: 1 },
  aero: { pal: 7, dk: false, sh: 1, fi: 3, ti: 0 },
};

/** The theme's own options: [id, label, option labels, default]. Values are the option's index (Sí = 1, No = 0). */
export type OwnOpt = { id: string; label: string; opts: string[]; def: number };
const yesNo = ["No", "Sí"];
export const OWN: Record<OsLayout, OwnOpt[]> = {
  mosaico: [{ id: "sep", label: "Separación", opts: ["Juntos", "Normal", "Separados"], def: 1 }, { id: "vivos", label: "Mosaicos vivos", opts: yesNo, def: 1 },
    { id: "letra", label: "Letra", opts: ["Fina", "Grotesca", "Ubuntu"], def: 0 }],
  kawaii: [{ id: "borde", label: "Bordes", opts: ["Pixel", "Suaves", "Sin borde"], def: 0 }, { id: "deco", label: "Stickers", opts: yesNo, def: 1 },
    { id: "letra", label: "Letra", opts: ["Pixel", "Redonda", "Burbuja"], def: 0 }],
  grilla: [{ id: "linea", label: "Líneas", opts: ["Finas", "Medias", "Gruesas"], def: 1 }, { id: "numeros", label: "Numeración", opts: yesNo, def: 1 },
    { id: "letra", label: "Letra", opts: ["Pixel", "Terminal", "Máquina"], def: 0 }],
  fotoblog: [{ id: "borde", label: "Bordes de las cajas", opts: ["Fino", "Doble", "Punteado"], def: 0 }, { id: "letra", label: "Letra", opts: ["Verdana", "Georgia", "Trebuchet"], def: 0 },
    { id: "marco", label: "Foto con marco", opts: yesNo, def: 0 }],
  aero: [{ id: "vidrio", label: "Transparencia", opts: ["Poca", "Media", "Mucha"], def: 1 }, { id: "brillo", label: "Reflejo en las ventanas", opts: yesNo, def: 0 },
    { id: "letra", label: "Letra", opts: ["Ubuntu", "Calibri", "Droid Sans"], def: 0 }],
};

/** The 3 wallpapers of each theme (names; light / dark), then «Tu foto». */
export function wallpaperNames(l: OsLayout, dark: boolean): string[] {
  return {
    mosaico: ["Liso", "Degradé", "Tu foto"],
    kawaii: dark ? ["Estrellas", "Cuadrícula", "Brillo"] : ["Lunares", "Cuadros", "Nubes"],
    grilla: ["Cuadrícula", "Liso", "Puntos"],
    fotoblog: ["Tile", "Estrellas", "Glitter"],
    aero: dark ? ["Noche", "Fondo del mar", "Aurora"] : ["Cielo", "Agua", "Aurora"],
  }[l];
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const int = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === "number" && isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : undefined;

/** Only known keys and safe values (the card's JSON is written by its owner's browser). */
export function cleanOsLook(l: OsLayout, raw: unknown): OsLook | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const out: OsLook = {};
  const pal = int(r.pal, 0, ACC.length - 1); if (pal !== undefined) out.pal = pal;
  if (typeof r.c === "string" && HEX.test(r.c)) out.c = r.c.toLowerCase();
  if (typeof r.dk === "boolean") out.dk = r.dk;
  const wp = int(r.wp, 0, 3); if (wp !== undefined) out.wp = wp;
  const sh = int(r.sh, 0, 5); if (sh !== undefined) out.sh = sh;
  const fi = int(r.fi, 0, 5); if (fi !== undefined) out.fi = fi;
  const ti = int(r.ti, 0, 2); if (ti !== undefined) out.ti = ti;
  if (r.o && typeof r.o === "object" && !Array.isArray(r.o)) {
    const o: Record<string, number> = {};
    for (const opt of OWN[l]) { const v = int((r.o as Record<string, unknown>)[opt.id], 0, opt.opts.length - 1); if (v !== undefined) o[opt.id] = v; }
    if (Object.keys(o).length) out.o = o;
  }
  return Object.keys(out).length ? out : undefined;
}
export function cleanOs(raw: unknown): Partial<Record<OsLayout, OsLook>> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: Partial<Record<OsLayout, OsLook>> = {};
  for (const l of OS_LAYOUTS) { const v = cleanOsLook(l, (raw as Record<string, unknown>)[l]); if (v) out[l] = v; }
  return Object.keys(out).length ? out : undefined;
}

// ── Color math (the prototype's look.js) ──────────────────────────────────────────────────────────────────────────
export function toHsl(hex: string): [number, number, number] {
  const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(...v), mn = Math.min(...v), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === v[0] ? (v[1] - v[2]) / d + (v[1] < v[2] ? 6 : 0) : mx === v[1] ? (v[2] - v[0]) / d + 2 : (v[0] - v[1]) / d + 4;
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}
/** The same color as hs(h, s, l) as #rrggbb (for code that mixes hex colors). */
export function hslHex(h: number, s: number, l: number): string {
  const S = s / 100, L = l / 100, k = (n: number) => (n + h / 30) % 12, a = S * Math.min(L, 1 - L);
  const f = (n: number) => Math.round(255 * (L - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return `#${[f(0), f(8), f(4)].map(x => x.toString(16).padStart(2, "0")).join("")}`;
}
export const hs = (h: number, s: number, l: number, a?: number) => `hsla(${h},${s}%,${l}%,${a === undefined ? 1 : a})`;

export type OsApp = "wall" | "friends" | "mp3" | "board" | "notes" | "shelf" | "apps" | "settings" | "frags";
const APPH: Record<OsApp, number> = { wall: 335, friends: 150, mp3: 30, board: 210, notes: 46, shelf: 270, apps: 250, settings: 265, frags: 95 };
export const GLY: Record<OsApp, string> = {
  wall: "M4 5h16v11H9l-5 4z", friends: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 0 1 0 6M18 15c2 .5 3 2.5 3 5",
  mp3: "M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z", board: "M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z",
  notes: "M5 4h14v10l-6 6H5zM13 20v-6h6", shelf: "M4 3h16v18H4zM4 10.5h16M4 16.5h16M7 10.5V6h2.5v4.5M11.5 10.5V7.5h3v3M8 16.5v-3h3v3M14 16.5v-4.5h2.5v4.5", apps: "M5 5h4v4H5zM15 5h4v4h-4zM5 15h4v4H5zM15 15h4v4h-4z", settings: "M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4",
  frags: "M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z",
};
export interface IconLook { r: string; bg: string; fg: string; sh: string; d: string }

/** Everything a theme needs, resolved from the saved look and the theme's defaults. */
export interface OsResolved {
  layout: OsLayout; accHex: string; ah: number; asat: number; grey: boolean; dark: boolean;
  wp: number; shape: number; fill: number; tint: number; own: Record<string, number>;
  icon: (id: OsApp, size: number, edge?: string) => IconLook;
}
export function resolveOs(layout: OsLayout, saved: OsLook | undefined): OsResolved {
  const d = DEF[layout], s = saved ?? {};
  const accHex = s.c && HEX.test(s.c) ? s.c : ACC[(s.pal ?? d.pal) % ACC.length][1];
  const [ah, asat] = toHsl(accHex);
  const grey = asat < 20, dark = s.dk ?? d.dk;
  const shape = s.sh ?? d.sh, fill = s.fi ?? d.fi, tint = s.ti ?? d.ti;
  const own: Record<string, number> = {};
  for (const o of OWN[layout]) own[o.id] = s.o?.[o.id] ?? o.def;
  const icon = (id: OsApp, size: number, edge?: string): IconLook => {
    const mono = tint === 2;
    const h = tint === 0 ? APPH[id] : ah, sat = mono || (tint === 1 && grey) ? 0 : tint === 1 ? Math.max(asat, 60) : 78;
    const strong = mono ? hs(0, 0, dark ? 90 : 18) : hs(h, sat, dark ? 64 : 52);
    const light = mono ? hs(0, 0, dark ? 22 : 92) : hs(h, sat, dark ? 22 : 90);
    const lighter = mono ? hs(0, 0, dark ? 70 : 60) : hs(h, sat, dark ? 80 : 78);
    const onStrong = mono && dark ? "#111" : "#fff";
    const r = ["0", `${Math.round(size * 0.22)}px`, "50%", `${Math.round(size * 0.36)}px`, "50% 50% 50% 16%", `${Math.round(size * 0.44)}px ${Math.round(size * 0.1)}px`][shape];
    const e = edge || (dark ? "#000" : "#1b1b1f");
    const F = [
      { bg: light, fg: strong, sh: "none" },
      { bg: strong, fg: onStrong, sh: "none" },
      { bg: "transparent", fg: strong, sh: `inset 0 0 0 2px ${strong}` },
      { bg: `linear-gradient(180deg,${lighter},${strong})`, fg: onStrong, sh: "inset 0 1px 0 rgba(255,255,255,.65),inset 0 -6px 12px rgba(0,0,0,.14),0 4px 10px rgba(0,0,0,.22)" },
      { bg: dark ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.6)", fg: strong, sh: "inset 0 0 0 1px rgba(255,255,255,.6),0 4px 12px rgba(0,0,0,.14)" },
      { bg: strong, fg: onStrong, sh: `0 0 0 2px ${e},3px 3px 0 ${e}` },
    ][fill];
    return { r, bg: F.bg, fg: F.fg, sh: F.sh, d: GLY[id] };
  };
  return { layout, accHex, ah, asat, grey, dark, wp: s.wp ?? 0, shape, fill, tint, own, icon };
}
/** Readable ink on the accent (the prototype's toHsl(..)[2] > 62). */
export const onAccent = (hex: string) => (toHsl(hex)[2] > 62 ? "#111" : "#fff");

/** Shape and fill names (Personalizar › Íconos). */
export const SHAPE_NAMES = ["Cuadrado", "Redondeado", "Círculo", "Squircle", "Gota", "Hoja"];
export const FILL_NAMES = ["Suave", "Lleno", "Contorno", "Gel", "Vidrio", "Pixel"];
export const TINT_NAMES = ["Cada app el suyo", "Del color", "Mono"];

// ── Widgets of the Inicio and their order (free for everyone, card.pocket.ord) ─────────────────────────────────
/** The apps that live as a widget on the Inicio. A new app becomes a widget by joining this list (and WidgetBody). */
export type PocketWidget = "wall" | "friends" | "mp3" | "board" | "notes" | "shelf";
export const WIDGETS: readonly PocketWidget[] = ["wall", "friends", "mp3", "board", "notes", "shelf"];
/** Lugares del Inicio (cada tema tiene 5): lo que pasa de ahí queda en «Todas las apps». */
export const HOME_SLOTS = 5;
export const isWidget = (v: unknown): v is PocketWidget => typeof v === "string" && (WIDGETS as readonly string[]).includes(v);
/** Each theme's own order: its slots go from big to small, and the Muro always comes first. */
export const DEFAULT_ORDER: Record<PocketLayout, readonly PocketWidget[]> = {
  dock: ["wall", "mp3", "friends", "notes", "board", "shelf"],
  mosaico: ["wall", "friends", "mp3", "board", "notes", "shelf"],
  kawaii: ["wall", "friends", "board", "notes", "mp3", "shelf"],
  grilla: ["wall", "board", "mp3", "friends", "notes", "shelf"],
  fotoblog: ["wall", "board", "mp3", "notes", "friends", "shelf"],
  aero: ["wall", "board", "mp3", "friends", "notes", "shelf"],
};
/** A clean saved order: known widgets, once each. Undefined when nothing valid is left. */
export function cleanOrder(raw: unknown): PocketWidget[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out = [...new Set(raw.filter(isWidget))];
  return out.length ? out : undefined;
}
/** The Inicio's order: the saved one (or the theme's), only what is shown, and what the saved one lacks (a new app)
 * goes where the theme puts it. One order for every theme: each theme lays it on its own slots. */
export function orderFor(layout: PocketLayout, saved: readonly PocketWidget[] | undefined, avail: readonly string[]): PocketWidget[] {
  const def = DEFAULT_ORDER[layout];
  const out = (saved?.length ? [...saved] : [...def]).filter(w => avail.includes(w));
  for (const w of def) if (avail.includes(w) && !out.includes(w)) {
    // after the widget that comes before it in the theme's order (or first)
    const k = def.indexOf(w);
    const prev = def.slice(0, k).reverse().find(x => out.includes(x));
    out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, w);
  }
  return [...new Set(out)];
}
/** Swap two widgets of an order. */
export function swapOrder(order: readonly PocketWidget[], a: PocketWidget, b: PocketWidget): PocketWidget[] {
  const out = [...order], i = out.indexOf(a), j = out.indexOf(b);
  if (i < 0 || j < 0 || i === j) return out;
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
