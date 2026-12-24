/**
 * Pocket OS (2026-12-14): the back of the card as the owner's phone. Pure logic shared by the editor, the visitor's
 * view and the tests. The database repeats the paid part (supabase/migrations/20261214150000_pocket_guard.sql:
 * `_pocket_clean`): keep both in step.
 *
 * What a card stores — nothing is migrated, today's fields keep their place:
 *  - commentsBox (today's «Muro» menu): bgMode / fxMode / font / color / accent / radius / hidden / button.
 *  - wallEffects (today's own wall background and effects).
 *  - pocket (new, ~20–200 bytes): only what is new in Pocket OS. Short keys.
 *
 * Plans (docs/pocket-os/IMPLEMENTACION.md):
 *  - The Dock's quick styles (`t`) and icons (`ic`, `ip`) are free (2026-12-22). The 5 new themes (`l`, `os`) are Premium.
 *  - The wallpaper (`wp`, `dim`, commentsBox / wallEffects background) and everything else stay free.
 *  - The MP3 player is the existing Pro feature (proPlayer, Widgets): Pro / Fundador. Uploading songs is a second,
 *    separate check (LIMITS[tier].songs: 3 songs, 8 MB, MP3).
 */
import type { CommentsBoxStyle, ProfileCardData, ProPlayer } from "@/types";
import { limitsOf, type ProTier } from "@/lib/proCore";
import { cleanOrder, cleanOs, isOsLayout, type OsLayout, type OsLook, type PocketLayout, type PocketWidget } from "@/lib/pocketOs";
import { cleanDeco, cleanLay, type Deco, type PocketLay } from "@/lib/pocketFree";

/** board = MyBoard, notes = Note it, apps = «Todas las apps» (Pocket OS 2, 2026-12-17). */
export type PocketApp = "wall" | "friends" | "mp3" | "frags" | "settings" | "board" | "notes" | "shelf" | "apps";
export type TileStyle = "solid" | "glass" | "outline" | "bevel";
export type Pal = "multi" | "pastel" | "accent" | "mono";
export type IconStyle = "gel" | "flat" | "bb" | "line" | "pixel";
export type NavStyle = "pearl" | "keys" | "bar";
/** card / none / own = the back's effects as today (commentsBox.fxMode); the others are light CSS overlays. */
export type PocketFx = "card" | "none" | "own" | "glitter" | "holo" | "scan";
/** card = the card's background (today's default) · own = today's own wall background · the rest: house wallpapers. */
export type Wallpaper = "card" | "own" | keyof typeof WALLPAPERS;

/** What card.pocket holds. Every key optional; absent = the theme's value, else today's back. */
export interface PocketPrefs {
  /** Theme id (free since 2026-12-22). Since Pocket OS 2: the Dock's «estilos rápidos». */
  t?: string;
  /** Pocket OS 2 layout (Premium; absent = Dock). */
  l?: OsLayout;
  /** Pocket OS 2: each layout's own look (Premium). */
  os?: Partial<Record<OsLayout, OsLook>>;
  /** Wallpaper (free). */
  wp?: Wallpaper;
  /** Darken the wallpaper, 0–60 % (free). */
  dim?: number;
  /** Background overlay effect: glitter / holo / scan (free; card / none / own stay in commentsBox.fxMode). */
  fx?: "glitter" | "holo" | "scan";
  tile?: TileStyle; tp?: Pal; live?: boolean;
  /** Icon style and color (free since 2026-12-22). */
  ic?: IconStyle; ip?: Pal;
  th?: "dark" | "light"; nav?: NavStyle;
  /** Apps a visit doesn't see (the Muro is always there). */
  hide?: PocketApp[];
  /** The Inicio's widgets in order, big slot first (free; absent = the theme's own order, the Muro first). */
  ord?: PocketWidget[];
  /** Widgets the owner took off the Inicio (free; Personalizar › Widgets › «En tu inicio»). The app stays in «Todas las apps». */
  off?: PocketWidget[];
  /** Pocket libre (2026-12-24, free): where each widget is and how big (pocketFree.ts); absent = the theme's slots. */
  lay?: PocketLay;
  /** The owner's stickers and notes over the Inicio (free; stickers follow the account's limit). */
  deco?: Deco[];
  /** The old wall look, kept once the first time a theme replaced it («Volver a mi estilo de antes»). */
  prev?: CommentsBoxStyle;
}

/** Keys of card.pocket that only a Premium account may use: the 5 new themes and their looks. The Dock's quick styles
 * (`t`) and icons (`ic`, `ip`) are free since 2026-12-22 (pedido del usuario). */
export const POCKET_PREMIUM_KEYS = ["l", "os"] as const;
export type PocketPremiumKey = typeof POCKET_PREMIUM_KEYS[number];

export const WALLPAPERS = {
  negro: { label: "Negro", css: "#000", light: false },
  bb: { label: "Acero", css: "repeating-linear-gradient(0deg, rgba(255,255,255,.025) 0 1px, transparent 1px 3px), radial-gradient(120% 70% at 50% 0%, #3d4b5c 0%, #1b232d 55%, #0b0f14 100%)", light: false },
  nube: { label: "Nube", css: "radial-gradient(90% 60% at 70% 20%, #ffffff 0%, #dfe6ef 40%, #aeb9c8 100%)", light: true },
  y2k: { label: "Cromo", css: "linear-gradient(170deg, #f4f7fb 0%, #9fb3c8 30%, #e8eef5 50%, #6d84a0 75%, #dfe7f0 100%)", light: true },
  pastel: { label: "Pastel", css: "radial-gradient(circle at 20% 20%, rgba(255,255,255,.7) 0 2px, transparent 3px) 0 0 / 26px 26px, linear-gradient(160deg, #ffd6ec 0%, #e5d9ff 50%, #c9f3e6 100%)", light: true },
  papel: { label: "Papel", css: "linear-gradient(rgba(0,0,0,.045) 1px, transparent 1px) 0 0 / 100% 20px, linear-gradient(90deg, rgba(0,0,0,.045) 1px, transparent 1px) 0 0 / 20px 100%, #ECEAE4", light: true },
  noche: { label: "Noche", css: "radial-gradient(2px 2px at 20% 30%, #fff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 70% 60%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 40% 80%, #fff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 85% 15%, #fff 50%, transparent 51%), linear-gradient(180deg, #0b1030 0%, #1b1446 60%, #3a1d52 100%)", light: false },
  lima: { label: "Lima", css: "linear-gradient(160deg, #e9ff9b 0%, #c6ff3a 45%, #4f8a10 100%)", light: true },
  vhs: { label: "VHS", css: "repeating-linear-gradient(0deg, rgba(255,255,255,.04) 0 2px, transparent 2px 4px), linear-gradient(135deg, #ff3d7f 0%, #7a2cff 50%, #00d4ff 100%)", light: false },
  grafito: { label: "Grafito", css: "linear-gradient(180deg, #2b2a30 0%, #151418 100%)", light: false },
} as const;
export const isHouseWallpaper = (v: unknown): v is keyof typeof WALLPAPERS => typeof v === "string" && Object.prototype.hasOwnProperty.call(WALLPAPERS, v);

/** Everything the phone looks like, resolved. */
export interface PocketLook {
  wallpaper: Wallpaper; dim: number; fx: PocketFx;
  tileStyle: TileStyle; tilePal: Pal; live: boolean;
  iconStyle: IconStyle; iconPal: Pal;
  theme: "dark" | "light"; accent: string; ink?: string; font?: string; radius: number; nav: NavStyle;
}
/** A theme sets these; font is a family name of the font list. */
type ThemeLook = Partial<Omit<PocketLook, "ink">>;

export const DEFAULT_LOOK: PocketLook = {
  wallpaper: "card", dim: 0, fx: "card", tileStyle: "glass", tilePal: "multi", live: true, iconStyle: "gel", iconPal: "multi",
  theme: "dark", accent: "#ff4d6d", radius: 20, nav: "pearl",
};

/** Themes live here, not in the database: a card stores only `pocket.t`. A published theme is never edited (every card
 * using it would change without asking): add a new one instead. */
export const POCKET_THEMES: { id: string; label: string; look: ThemeLook }[] = [
  { id: "myland", label: "myLand", look: {} },
  { id: "lumia", label: "Mosaico", look: { wallpaper: "negro", tileStyle: "solid", tilePal: "multi", iconStyle: "flat", iconPal: "multi", radius: 0, nav: "keys", accent: "#1BA1E2", fx: "none", theme: "dark" } },
  { id: "bb", label: "Clásico", look: { wallpaper: "bb", tileStyle: "bevel", tilePal: "mono", iconStyle: "bb", iconPal: "multi", radius: 6, nav: "pearl", accent: "#4FB3FF", fx: "none", live: false, theme: "dark" } },
  { id: "y2k", label: "Cyber Y2K", look: { wallpaper: "y2k", theme: "light", tileStyle: "glass", tilePal: "accent", iconStyle: "gel", iconPal: "accent", accent: "#3D7BFF", radius: 18, font: "Quicksand", fx: "holo" } },
  { id: "pastel", label: "Pastel", look: { wallpaper: "pastel", theme: "light", tileStyle: "solid", tilePal: "pastel", iconStyle: "gel", iconPal: "pastel", accent: "#FF8FC4", radius: 22, font: "Quicksand", nav: "bar", fx: "glitter" } },
  { id: "minimal", label: "Mínimo retro", look: { wallpaper: "papel", theme: "light", tileStyle: "outline", tilePal: "mono", iconStyle: "line", iconPal: "mono", accent: "#121015", radius: 4, font: "Space Mono", nav: "bar", fx: "none", live: false } },
  { id: "aero", label: "Aero", look: { wallpaper: "nube", theme: "light", tileStyle: "glass", tilePal: "multi", iconStyle: "gel", iconPal: "multi", accent: "#1BA1E2", radius: 16 } },
  { id: "pixel", label: "Pixel", look: { wallpaper: "vhs", tileStyle: "outline", tilePal: "accent", iconStyle: "pixel", iconPal: "accent", accent: "#C6FF3A", font: "Space Mono", radius: 0, fx: "scan", theme: "dark" } },
  { id: "noche", label: "Noche", look: { wallpaper: "noche", tileStyle: "glass", tilePal: "accent", iconStyle: "flat", iconPal: "accent", accent: "#B98BFF", radius: 18, fx: "glitter", theme: "dark" } },
];
export const themeOf = (id: string | undefined) => POCKET_THEMES.find(t => t.id === id) ?? POCKET_THEMES[0];
export const isThemeId = (v: unknown): v is string => typeof v === "string" && POCKET_THEMES.some(t => t.id === v);

const APPS: readonly PocketApp[] = ["wall", "friends", "mp3", "frags", "settings", "board", "notes", "shelf", "apps"];
const HEX = /^#[0-9a-fA-F]{6}$/;
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | undefined => (list.includes(v as T) ? (v as T) : undefined);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Only known keys and safe values (a card's JSON is written by its owner's browser: never trust it). */
export function cleanPocket(raw: unknown): PocketPrefs {
  if (!isObj(raw)) return {};
  const out: PocketPrefs = {};
  if (isThemeId(raw.t) && raw.t !== "myland") out.t = raw.t;
  if (isOsLayout(raw.l)) out.l = raw.l;
  const os = cleanOs(raw.os); if (os) out.os = os;
  if (raw.wp === "card" || raw.wp === "own" || isHouseWallpaper(raw.wp)) out.wp = raw.wp;
  if (typeof raw.dim === "number" && isFinite(raw.dim)) out.dim = Math.max(0, Math.min(60, Math.round(raw.dim)));
  const fx = oneOf(raw.fx, ["glitter", "holo", "scan"] as const); if (fx) out.fx = fx;
  const tile = oneOf(raw.tile, ["solid", "glass", "outline", "bevel"] as const); if (tile) out.tile = tile;
  const tp = oneOf(raw.tp, ["multi", "pastel", "accent", "mono"] as const); if (tp) out.tp = tp;
  if (typeof raw.live === "boolean") out.live = raw.live;
  const ic = oneOf(raw.ic, ["gel", "flat", "bb", "line", "pixel"] as const); if (ic) out.ic = ic;
  const ip = oneOf(raw.ip, ["multi", "pastel", "accent", "mono"] as const); if (ip) out.ip = ip;
  const th = oneOf(raw.th, ["dark", "light"] as const); if (th) out.th = th;
  const nav = oneOf(raw.nav, ["pearl", "keys", "bar"] as const); if (nav) out.nav = nav;
  if (Array.isArray(raw.hide)) {
    const hide = [...new Set(raw.hide.filter((a): a is PocketApp => APPS.includes(a as PocketApp) && a !== "wall" && a !== "settings"))];
    if (hide.length) out.hide = hide;
  }
  const ord = cleanOrder(raw.ord); if (ord) out.ord = ord;
  const off = cleanOrder(raw.off); if (off) out.off = off;
  const lay = cleanLay(raw.lay); if (lay) out.lay = lay;
  const deco = cleanDeco(raw.deco); if (deco) out.deco = deco;
  if (isObj(raw.prev)) out.prev = raw.prev as CommentsBoxStyle;
  return out;
}

/** The Premium keys this pocket uses (for the paywall and the «tu celular usa cosas Premium» checks). */
export const pocketPremiumUsed = (p: PocketPrefs | undefined | null): PocketPremiumKey[] =>
  p ? POCKET_PREMIUM_KEYS.filter(k => p[k] !== undefined) : [];

/** The pocket without its Premium keys (what an account without Premium keeps). */
export function stripPocketPremium(p: PocketPrefs | undefined | null): PocketPrefs | undefined {
  if (!p) return p ?? undefined;
  const out: PocketPrefs = { ...p };
  for (const k of POCKET_PREMIUM_KEYS) delete out[k];
  return out;
}

/** Does going from `before` to `after` turn on or change something Premium? (Changing only free keys never does,
 * so a wallpaper change can't carry a theme in with it; taking a Premium key away is always allowed.) */
export function pocketPremiumChange(before: PocketPrefs | undefined, after: PocketPrefs | undefined): boolean {
  const a = cleanPocket(after), b = cleanPocket(before);
  return POCKET_PREMIUM_KEYS.some(k => a[k] !== undefined && JSON.stringify(a[k]) !== JSON.stringify(b[k]));
}

/**
 * The phone's look. `premium` = may the OWNER of this card use themes and icons (their plan, read from the database:
 * premium_of / premium_list, never from the card). Without it the theme and the icon keys are ignored even if they
 * are in the JSON: the phone shows the default theme and icons with the owner's free choices (wallpaper, interface).
 */
export function resolvePocketLook(card: Pick<ProfileCardData, "commentsBox" | "pocket">, premium: boolean): PocketLook {
  const p = cleanPocket(card.pocket);
  const s = card.commentsBox;
  void premium; // Dock: quick styles and icons are free (2026-12-22); the paid themes are decided by layoutOf.
  const theme = themeOf(p.t).look;
  const look: PocketLook = { ...DEFAULT_LOOK, ...theme };
  // Today's wall fields (free), only when the owner set them.
  const bgMode = s?.bgMode ?? (s?.bg || s?.bgImage ? "own" : undefined);
  if (bgMode === "own" || bgMode === "card") look.wallpaper = bgMode;
  const fxMode = s?.fxMode ?? (s?.fx === false ? "none" : undefined);
  if (fxMode) look.fx = fxMode;
  if (s?.font && /^[A-Za-z0-9 ]{1,40}$/.test(s.font)) look.font = s.font;
  if (s?.color && HEX.test(s.color)) look.ink = s.color;
  if (s?.accent && HEX.test(s.accent)) look.accent = s.accent;
  if (typeof s?.radius === "number" && isFinite(s.radius)) look.radius = Math.max(0, Math.min(40, s.radius));
  // Pocket's own free keys.
  if (p.wp) look.wallpaper = p.wp;
  if (p.dim !== undefined) look.dim = p.dim;
  if (p.fx) look.fx = p.fx;
  if (p.tile) look.tileStyle = p.tile;
  if (p.tp) look.tilePal = p.tp;
  if (p.live !== undefined) look.live = p.live;
  if (p.th) look.theme = p.th;
  if (p.nav) look.nav = p.nav;
  if (p.ic) look.iconStyle = p.ic;
  if (p.ip) look.iconPal = p.ip;
  return look;
}

/** commentsBox.fxMode / bgMode as the back's CardLayers must draw them for this look (WallPanel → wallBackEffects). */
export function backModesOf(look: PocketLook): { bgMode: "card" | "own"; fxMode: "card" | "none" | "own" } {
  return {
    bgMode: look.wallpaper === "own" ? "own" : "card",
    fxMode: look.fx === "card" || look.fx === "own" ? look.fx : look.fx === "none" ? "none" : look.wallpaper === "card" || look.wallpaper === "own" ? "card" : "none",
  };
}

/** Applying a theme: the theme's own values must show, so today's style fields step aside (kept once in `prev`). */
export function applyThemePatch(card: Pick<ProfileCardData, "commentsBox" | "pocket">, themeId: string): Pick<ProfileCardData, "commentsBox" | "pocket"> {
  const p = cleanPocket(card.pocket);
  const s = card.commentsBox ?? {};
  const styleKeys: (keyof CommentsBoxStyle)[] = ["bgMode", "fxMode", "font", "color", "accent", "radius", "bg", "bgImage", "opacity", "fx"];
  const hadStyle = styleKeys.some(k => s[k] !== undefined);
  const nextBox: CommentsBoxStyle = { ...s };
  for (const k of styleKeys) delete nextBox[k];
  const keep: PocketPrefs = { ...(p.hide ? { hide: p.hide } : {}), ...(p.ord ? { ord: p.ord } : {}), ...(p.off ? { off: p.off } : {}), ...(p.lay ? { lay: p.lay } : {}), ...(p.deco ? { deco: p.deco } : {}), ...(p.prev ? { prev: p.prev } : hadStyle ? { prev: pick(s, styleKeys) } : {}) };
  const t = isThemeId(themeId) && themeId !== "myland" ? themeId : undefined;
  return { commentsBox: Object.keys(nextBox).length ? nextBox : undefined, pocket: { ...keep, ...(t ? { t } : {}) } };
}
const pick = (s: CommentsBoxStyle, keys: (keyof CommentsBoxStyle)[]): CommentsBoxStyle => {
  const o: Record<string, unknown> = {};
  for (const k of keys) if (s[k] !== undefined) o[k] = s[k];
  return o as CommentsBoxStyle;
};

/** «Volver a mi estilo de antes»: the old wall look back, no theme. */
export function restorePrevPatch(card: Pick<ProfileCardData, "commentsBox" | "pocket">): Pick<ProfileCardData, "commentsBox" | "pocket"> | null {
  const p = cleanPocket(card.pocket);
  if (!p.prev) return null;
  const rest: PocketPrefs = { ...p }; delete rest.t; delete rest.prev;
  for (const k of ["wp", "fx", "tile", "tp", "ic", "ip", "th", "nav", "dim", "live"] as const) delete rest[k];
  return { commentsBox: { ...card.commentsBox, ...p.prev }, pocket: Object.keys(rest).length ? rest : undefined };
}

// ── Apps ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Muro is always there; Personalizar is the owner's. Fragmentos ya no es una app (2026-12-21): sus reposts son el
 * álbum «Reposts» de MyBoard; el id "frags" sigue en el tipo para leer datos viejos (hide) sin romper. */
export const POCKET_APPS: { id: PocketApp; label: string; owner?: boolean; fixed?: boolean }[] = [
  { id: "wall", label: "Muro", fixed: true }, { id: "friends", label: "Amigos" }, { id: "mp3", label: "MP3" },
  { id: "board", label: "MyBoard" }, { id: "shelf", label: "Intereses" }, { id: "notes", label: "Note it" },
  { id: "apps", label: "Todas las apps", fixed: true }, { id: "settings", label: "Personalizar", owner: true },
];
/** The layout a viewer sees: the owner's choice only when the owner's plan has Premium (else Dock, choice kept). */
export const layoutOf = (p: PocketPrefs, premium: boolean): PocketLayout => (premium && p.l ? p.l : "dock");

/**
 * The apps a viewer gets. A visit never gets Personalizar nor an app the owner hid, and gets MP3 only when the owner's
 * plan includes the player (`ownerPlayer`, from the database) and there is something to play: never a locked app or one
 * that doesn't work. The owner always sees everything (hidden ones marked) and can explore MP3 before paying.
 */
export function appsFor(o: { owner: boolean; hidden: PocketApp[]; ownerPlayer: boolean; playerOn: boolean; tracks: number; notes?: boolean; shelf?: number }) {
  return POCKET_APPS.filter(a => {
    // Note it is there only when its switch (Widgets) is on, for everyone (the owner turns it on in Personalizar).
    if (a.id === "notes") return !!o.notes && (o.owner || !o.hidden.includes("notes"));
    if (o.owner) return true;
    if (a.owner || o.hidden.includes(a.id)) return false;
    if (a.id === "mp3") return o.ownerPlayer && o.playerOn && o.tracks > 0;
    // Vitrina: a visit sees it only when it has something.
    if (a.id === "shelf") return (o.shelf ?? 0) > 0;
    return true;
  }).map(a => a.id);
}

// ── Mejores amigos ───────────────────────────────────────────────────────────────────────────────────────────────
export const MAX_BEST_FRIENDS = 9;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function cleanBestFriends(raw: unknown, self?: string | null): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((x): x is string => typeof x === "string" && UUID.test(x) && x !== self))].slice(0, MAX_BEST_FRIENDS);
}

// ── MP3 (the existing Pro player, card.proPlayer) ────────────────────────────────────────────────────────────────
export type Mp3Skin = "ipod" | "wmp" | "bb" | "min";
export const MP3_SKINS: { id: Mp3Skin; label: string }[] = [
  { id: "ipod", label: "iPod Classic" }, { id: "wmp", label: "Windows Media Player" }, { id: "bb", label: "BlackBerry" }, { id: "min", label: "Minimalista oscuro" },
];
/** Old skins read as one of the four (nothing is rewritten: the next save of the owner writes the new one). */
export const mp3SkinOf = (skin: ProPlayer["skin"] | undefined): Mp3Skin => (skin === "ipod" || skin === "wmp" || skin === "bb" || skin === "min" ? skin : skin === "cassette" ? "min" : "ipod");
/** What each device lets you change: c = its color, v = its variant. First option = default. */
export const MP3_OPTS: Record<Mp3Skin, { c: { label: string; opts: [string, string][] }; v: { label: string; opts: [string, string][] } }> = {
  ipod: { c: { label: "Carcasa", opts: [["white", "Blanca"], ["black", "Negra"], ["silver", "Plateada"]] }, v: { label: "Pantalla", opts: [["gray", "Clásica"], ["color", "Color"]] } },
  wmp: { c: { label: "Color", opts: [["blue", "Azul"], ["silver", "Plata"], ["olive", "Oliva"]] }, v: { label: "Visualización", opts: [["bars", "Barras"], ["wave", "Ondas"], ["ambient", "Ambiente"]] } },
  bb: { c: { label: "Color del LED", opts: [["blue", "Azul"], ["green", "Verde"], ["red", "Rojo"]] }, v: { label: "Vista", opts: [["cover", "Portada"], ["list", "Lista"]] } },
  min: { c: { label: "Acento", opts: [["#FFFFFF", "Blanco"], ["#C6FF3A", "Lima"], ["#FF5C9A", "Rosa"], ["#9ED8FF", "Celeste"]] }, v: { label: "Fondo", opts: [["cover", "Color de la portada"], ["black", "Negro puro"]] } },
};
export function mp3LookOf(pl: ProPlayer | undefined, skin: Mp3Skin): { c: string; v: string } {
  const o = MP3_OPTS[skin], l = pl?.look?.[skin];
  const okC = o.c.opts.some(([id]) => id === l?.c), okV = o.v.opts.some(([id]) => id === l?.v);
  return { c: okC ? l!.c! : o.c.opts[0][0], v: okV ? l!.v! : o.v.opts[0][0] };
}

/** Plan checks, two separate ones (the existing matrix, proCore LIMITS + Widgets): */
/** 1. May this account use the player in its room / Pocket OS? Pro and Fundador. */
export const playerAllowed = (tier: ProTier | null | undefined): boolean => !!tier;
/** 2. How many songs may it upload (and how heavy)? LIMITS[tier]: Pro / Fundador 3 × 8 MB; others 0. */
export const songLimits = (tier: ProTier | null | undefined) => { const l = limitsOf(tier); return { songs: l.songs, songMb: l.songMb }; };

/** Does going from `before` to `after` turn the player on for the room? */
export const playerActivation = (before: ProPlayer | undefined, after: ProPlayer | undefined): boolean => !!after?.on && !before?.on;

/** Does saving `after` over `before` need the player's plan? Turning it on, or saving any style / option / song change.
 * Without the plan only turning it off and taking songs out are saved (an ex-Pro may still tidy up). */
export function playerChangeNeedsPlan(before: ProPlayer | undefined, after: ProPlayer | undefined): boolean {
  if (!after) return false;
  if (playerActivation(before, after)) return true;
  const b = before ?? { on: false, skin: "ipod", tracks: [] } as ProPlayer;
  const keys: (keyof ProPlayer)[] = ["skin", "color", "x", "y", "scale", "compact", "phone", "loop", "shuffle"];
  if (keys.some(k => after[k] !== b[k])) return true;
  if (JSON.stringify(after.look ?? null) !== JSON.stringify(b.look ?? null)) return true;
  // Songs: only taking some out (same order, same titles) is free.
  const left = b.tracks.filter(t => after.tracks.some(a => a.src === t.src));
  return after.tracks.length > b.tracks.length || after.tracks.some((t, i) => t.src !== left[i]?.src || t.title !== left[i]?.title);
}

const stickersOf = (p: PocketPrefs | undefined) => (cleanPocket(p).deco ?? []).filter(d => d.k === "s").map(d => d.id);

/**
 * The editor's check before any card change is applied (CanvasBoard › enqueueOp, every account): a theme or icon change
 * needs Premium; turning the player on or saving its style / options / songs needs Pro / Fundador. Returns the paywall to open, or null = go ahead.
 * `plan` = the CURRENT account's plan from its store (loaded from the database).
 */
export function pocketGate(cur: Pick<ProfileCardData, "pocket" | "proPlayer"> | undefined, patch: Partial<ProfileCardData>,
  plan: { premium: boolean; tier: ProTier | null | undefined }): "pocket" | "pocketStickers" | "music" | null {
  if (patch.pocket !== undefined && !plan.premium && pocketPremiumChange(cur?.pocket, patch.pocket)) return "pocket";
  // Stickers on the back are Premium (2026-12-24): the ones already there stay and can be moved, resized or taken out.
  if (patch.pocket !== undefined && !plan.premium) {
    const had = new Set(stickersOf(cur?.pocket));
    if (stickersOf(patch.pocket).some(id => !had.has(id))) return "pocketStickers";
  }
  if (patch.proPlayer !== undefined && !playerAllowed(plan.tier) && playerChangeNeedsPlan(cur?.proPlayer, patch.proPlayer)) return "music";
  return null;
}
