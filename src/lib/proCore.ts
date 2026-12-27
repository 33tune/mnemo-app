/** myLand Pro — the pure part (types, limits, parsing): used by the server and the browser. */
import { ART_IDS, type ArtId } from "./artBoxes";

export type ProTier = "pro" | "founder";

// ── Blinkies (Pro v2, 2026-11-30): little retro badges drawn with CSS from a tiny JSON — no image, no upload ──
export const BLINKIE_KINDS = ["blinkie", "button", "banner"] as const;
export type BlinkieKind = typeof BLINKIE_KINDS[number];
/** Pixel size at scale 1 (the classic web sizes). */
export const BLINKIE_SIZE: Record<BlinkieKind, [number, number]> = { blinkie: [150, 20], button: [88, 31], banner: [234, 60] };
export const BLINKIE_FONTS = ["pixel", "chunky", "terminal", "tahoma", "gothic", "cute"] as const;
export const BLINKIE_BGS = ["solid", "gradient", "stripes", "checker", "dots", "stars", "glitter"] as const;
export const BLINKIE_BORDERS = ["none", "solid", "dotted", "double", "pixel", "glow"] as const;
export const BLINKIE_ANIMS = ["none", "blink", "marquee", "rainbow", "sparkle", "bounce", "scan"] as const;
/** Text symbols (not emoji) for each side. */
export const BLINKIE_ICONS = ["♥", "★", "☠", "✝", "✦", "☾", "✿", "♛", "♫", "⚡", "☁", "✧", "♡", "☆", "✚", "⛧"] as const;
export interface Blinkie {
  id: string;
  kind: BlinkieKind;
  text: string;
  font: typeof BLINKIE_FONTS[number];
  ink: string;
  bg: { kind: typeof BLINKIE_BGS[number]; a: string; b?: string };
  border: { style: typeof BLINKIE_BORDERS[number]; color: string };
  anim: typeof BLINKIE_ANIMS[number];
  l?: string; r?: string;
}

// ── A post's look (stamped into each post when it is published) ──
export const THEMES = ["gothic", "scene", "win98", "kawaii", "matrix", "aero", "emo", "angel"] as const;
export type ThemeId = typeof THEMES[number];
// ── Boxes (Pro v2.1): the whole post's frame, made like a blinkie (the 8 themes are templates) ──
export const BOX_BGS = ["solid", "gradient", "vgradient", "stripes", "checker", "dots", "stars", "glitter", "scanlines",
  // 2026-12-26: cajas nuevas (the database keeps the look as it is: nothing to change there).
  "halftone", "lines", "grid", "rays", "aurora"] as const;
export const BOX_BORDERS = ["none", "solid", "dashed", "dotted", "double", "neon", "glow", "window", "comic", "pixel", "metal", "ants"] as const;
export const BOX_BARS = ["none", "win98", "aero", "y2k"] as const;
export const BOX_FX = ["breathe", "holo", "shine", "shadow", "twinkle", "scan", "flicker"] as const;
export interface BoxDesign {
  id: string;
  bg: { kind: typeof BOX_BGS[number]; a: string; b?: string };
  border: { style: typeof BOX_BORDERS[number]; color: string; w: number };
  radius: number;
  corner?: string;
  bar: typeof BOX_BARS[number];
  ink: string;
  fx?: typeof BOX_FX[number][];
  /** One of artBoxes.ts (wins over everything above) and its variant. */
  art?: ArtId; av?: number;
}
export const MAX_BOXES = 12;

export interface PostDeco { items: Blinkie[]; size: 1 | 2 | 3; place: "above" | "below" }
export interface PostLook {
  /** The bubble. */
  box?: PostBox;
  /** The whole post, custom… */
  card?: PostBox;
  /** …or a ready frame with personality (wins over `card`). Pro v2 only; v2.1 writes `frame`. */
  theme?: ThemeId;
  /** Pro v2.1: a box made in the box maker (wins over theme / card). */
  frame?: BoxDesign;
  pet?: { kind: string; mode?: "roam" | "sit" | "sleep" };
  /** 2026-12-01: up to 3 pets in a post (replaces `pet`). */
  pets?: { kind: string; mode?: "roam" | "sit" | "sleep" }[];
  deco?: PostDeco;
  /** The text style that goes with this design (letter, colors, size, animation) — part of a preset. */
  style?: { font?: string; color?: string; bg?: string; size?: number; fx?: string };
}
export interface LookPreset { id: string; name: string; look: PostLook }

/** What a Pro member chose (prefs, saved with set_pro_prefs). All optional. */
export interface ProPrefs {
  /** The design new posts get (the database stamps it into each post). */
  look?: PostLook;
  /** Post without design (keeps `look` for later). */
  plain?: boolean;
  /** The preset the active look came from (for "modificado"). */
  active?: string;
  /** From before 2026-12-28: kept, no longer shown (everybody started again with the new styles). */
  presets?: LookPreset[];
  /** What I saved in the writer (up to MAX_SAVED). There, even empty = this account already writes with the new one. */
  saved?: LookPreset[];
  /** My blinkie library. */
  blinkies?: Blinkie[];
  /** My box library. */
  boxes?: BoxDesign[];
  ring?: AvatarRing;
  /** Founder: the name in posts uses the card's name font / gradient. */
  nameFx?: boolean;
  /** The pet walking in MY room (first format: one pet). */
  roomPet?: { kind: string; on?: boolean };
  /** The pets walking in MY room (2026-12-01: up to 3; replaces roomPet). */
  roomPets?: string[];
  /** Widgets (2026-12-09): interruptor de las mascotas de la sala (guarda cuáles eligió). */
  petsOff?: boolean;
  badgeHidden?: boolean;
}
export interface ProInfo { tier: ProTier; serial: number | null; prefs: ProPrefs }

/** A post box (bubble or whole post). Kept small and cheap: no blur, one animated layer at most. */
export interface PostBox {
  bg?: { kind: "color" | "gradient" | "glass"; color?: string; to?: string; angle?: number };
  frame?: "none" | "thin" | "neon" | "glow" | "spin" | "dashed";
  frameColor?: string;
  frameColor2?: string;
  radius?: number;          // 0–28
  shape?: "bubble" | "round" | "square";
  shadow?: boolean;
  fx?: ("breathe" | "holo" | "shine")[];
}
export interface AvatarRing {
  style: "gradient" | "glow" | "neon" | "gold";
  colors?: string[];
  motion?: "still" | "spin" | "pulse";
  width?: number;           // 2–5
}

export interface ProLimits { postChars: number; images: number; stickers: number; spaceMb: number; songs: number; songMb: number }
export const FREE_LIMITS: ProLimits = { postChars: 280, images: 10, stickers: 10, spaceMb: 100, songs: 0, songMb: 0 };
export const LIMITS: Record<ProTier, ProLimits> = {
  pro: { postChars: 450, images: 15, stickers: 15, spaceMb: 150, songs: 3, songMb: 8 },
  founder: { postChars: 650, images: 25, stickers: 20, spaceMb: 250, songs: 3, songMb: 8 },
};
export const limitsOf = (tier: ProTier | null | undefined): ProLimits => (tier ? LIMITS[tier] : FREE_LIMITS);
/** 2026-12-01 (paywall): accounts created from this moment start with 3 images and 3 stickers and no room music;
 * older free accounts keep FREE_LIMITS. The cutoff is 24 h before the paywall went live (decided with the user). */
export const NEW_FREE_FROM = Date.parse("2026-11-30T17:00:00Z");
export const NEW_FREE_LIMITS: ProLimits = { ...FREE_LIMITS, images: 3, stickers: 3 };
export const isNewFreeAccount = (createdAt: string | null | undefined) => !!createdAt && Date.parse(createdAt) >= NEW_FREE_FROM;
export const freeLimitsFor = (createdAt: string | null | undefined): ProLimits => (isNewFreeAccount(createdAt) ? NEW_FREE_LIMITS : FREE_LIMITS);
export const MAX_PRESETS = 8, MAX_SAVED = 3;
export const MAX_BLINKIES = 24;
/** Blinkies on a post (2026-12-01: 12; with more than one they shrink into a grid, see DecoRow). */
export const MAX_DECO = 12;
/** Pets on a post. */
export const MAX_POST_PETS = 3;

export const PRO_BADGE = "/pro/badge-pro.webp";
export const FOUNDER_BADGE = "/pro/badge-founder.webp";
export const serialLabel = (n: number | null | undefined) => (n ? `#${String(n).padStart(4, "0")}` : "");

/** Anything parsed from the database (author_rooms / pro_members) → ProInfo, or null. */
export function proOf(raw: unknown): ProInfo | null {
  const r = raw as { tier?: string; serial?: number | null; prefs?: unknown } | null;
  if (!r || (r.tier !== "pro" && r.tier !== "founder")) return null;
  return { tier: r.tier, serial: typeof r.serial === "number" ? r.serial : null, prefs: cleanPrefs(r.prefs) };
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const hex = (v: unknown) => (typeof v === "string" && HEX.test(v) ? v : undefined);
const num = (v: unknown, a: number, b: number) => (typeof v === "number" && isFinite(v) ? Math.min(b, Math.max(a, v)) : undefined);
const oneOf = <T extends string>(v: unknown, list: readonly T[]) => (list.includes(v as T) ? (v as T) : undefined);
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined);
/** Plain text only: no markup characters, one line, max n. */
const txt = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[<>\n\r\t]/g, "").slice(0, n) : "");
const sid = (v: unknown) => (typeof v === "string" && /^[a-z0-9]{1,12}$/.test(v) ? v : undefined);

export function cleanBlinkie(raw: unknown): Blinkie | undefined {
  const b = obj(raw);
  if (!b) return undefined;
  const bg = obj(b.bg) ?? {}, bd = obj(b.border) ?? {};
  const icon = (v: unknown) => oneOf(v, BLINKIE_ICONS);
  const l = icon(b.l), r = icon(b.r), b2 = hex(bg.b);
  return {
    id: sid(b.id) ?? "b",
    kind: oneOf(b.kind, BLINKIE_KINDS) ?? "blinkie",
    text: txt(b.text, 40),
    font: oneOf(b.font, BLINKIE_FONTS) ?? "pixel",
    ink: hex(b.ink) ?? "#ffffff",
    bg: { kind: oneOf(bg.kind, BLINKIE_BGS) ?? "solid", a: hex(bg.a) ?? "#ff7ac0", ...(b2 ? { b: b2 } : null) },
    border: { style: oneOf(bd.style, BLINKIE_BORDERS) ?? "solid", color: hex(bd.color) ?? "#000000" },
    anim: oneOf(b.anim, BLINKIE_ANIMS) ?? "none",
    ...(l ? { l } : null), ...(r ? { r } : null),
  };
}
const blinkieList = (v: unknown, max: number) => (Array.isArray(v) ? (v.map(cleanBlinkie).filter(Boolean) as Blinkie[]).slice(0, max) : []);

export function cleanBoxDesign(raw: unknown): BoxDesign | undefined {
  const b = obj(raw);
  if (!b) return undefined;
  const bg = obj(b.bg) ?? {}, bd = obj(b.border) ?? {};
  const b2 = hex(bg.b), corner = oneOf(b.corner, BLINKIE_ICONS), art = oneOf(b.art, ART_IDS);
  const fx = Array.isArray(b.fx) ? b.fx.filter(x => (BOX_FX as readonly string[]).includes(x as string)) as BoxDesign["fx"] : undefined;
  return {
    id: sid(b.id) ?? "x",
    bg: { kind: oneOf(bg.kind, BOX_BGS) ?? "solid", a: hex(bg.a) ?? "#16141c", ...(b2 ? { b: b2 } : null) },
    border: { style: oneOf(bd.style, BOX_BORDERS) ?? "solid", color: hex(bd.color) ?? "#ffffff", w: num(bd.w, 1, 6) ?? 2 },
    radius: num(b.radius, 0, 28) ?? 12,
    ...(corner ? { corner } : null),
    bar: oneOf(b.bar, BOX_BARS) ?? "none",
    ink: hex(b.ink) ?? "#f4f2f7",
    ...(fx?.length ? { fx } : null),
    ...(art ? { art, ...(b.av ? { av: num(b.av, 0, 9) } : null) } : null),
  };
}

function cleanBox(raw: unknown): PostBox | undefined {
  const b = obj(raw);
  if (!b) return undefined;
  const bg = obj(b.bg);
  return {
    bg: bg ? { kind: oneOf(bg.kind, ["color", "gradient", "glass"] as const) ?? "color", color: hex(bg.color), to: hex(bg.to), angle: num(bg.angle, 0, 360) } : undefined,
    frame: oneOf(b.frame, ["none", "thin", "neon", "glow", "spin", "dashed"] as const),
    frameColor: hex(b.frameColor), frameColor2: hex(b.frameColor2),
    radius: num(b.radius, 0, 28),
    shape: oneOf(b.shape, ["bubble", "round", "square"] as const),
    shadow: b.shadow === true,
    fx: Array.isArray(b.fx) ? (b.fx.filter(x => ["breathe", "holo", "shine"].includes(x as string)) as PostBox["fx"]) : undefined,
  };
}

/** A post's look (also reads the first format, stamped before Pro v2: {box, card, pet:{kind,on}}). */
export function cleanLook(raw: unknown): PostLook {
  const l = obj(raw);
  const out: PostLook = {};
  if (!l) return out;
  const box = cleanBox(l.box), card = cleanBox(l.card), theme = oneOf(l.theme, THEMES);
  if (box) out.box = box;
  if (card) out.card = card;
  if (theme) out.theme = theme;
  const frame = cleanBoxDesign(l.frame);
  if (frame) out.frame = frame;
  const onePet = (raw: unknown) => {
    const pet = obj(raw);
    return pet && typeof pet.kind === "string" && /^[a-z]{2,16}$/.test(pet.kind) && pet.on !== false
      ? { kind: pet.kind, mode: oneOf(pet.mode, ["roam", "sit", "sleep"] as const) ?? "roam" } : null;
  };
  if (Array.isArray(l.pets)) {
    const seen = new Set<string>();
    const pets = l.pets.map(onePet).filter((x): x is NonNullable<ReturnType<typeof onePet>> => !!x && !seen.has(x.kind) && !!seen.add(x.kind)).slice(0, MAX_POST_PETS);
    if (pets.length) out.pets = pets;
  } else {
    const pet = onePet(l.pet);
    if (pet) out.pet = pet;
  }
  const st = obj(l.style);
  if (st) {
    const style: NonNullable<PostLook["style"]> = {};
    if (typeof st.font === "string" && /^[A-Za-z0-9 ]{1,40}$/.test(st.font)) style.font = st.font;
    if (hex(st.color)) style.color = hex(st.color);
    if (hex(st.bg)) style.bg = hex(st.bg);
    if (st.size === 12 || st.size === 15 || st.size === 18) style.size = st.size;
    if (typeof st.fx === "string" && /^[a-z]{2,12}$/.test(st.fx)) style.fx = st.fx;
    if (Object.keys(style).length) out.style = style;
  }
  const deco = obj(l.deco);
  if (deco) {
    const items = blinkieList(deco.items, MAX_DECO);
    if (items.length) out.deco = { items, size: (num(deco.size, 1, 3) ?? 1) as 1 | 2 | 3, place: deco.place === "above" ? "above" : "below" };
  }
  return out;
}
export const lookIsEmpty = (l: PostLook | undefined) => !l || Object.keys(l).length === 0;

/** Only known keys and safe values reach the CSS. */
export function cleanPrefs(raw: unknown): ProPrefs {
  const p = obj(raw) ?? {};
  const out: ProPrefs = {};
  // Pro v1 kept box / card / pet at the top: they become the look.
  const look = cleanLook(p.look ?? { box: p.box, card: p.card, pet: p.pet });
  if (!lookIsEmpty(look)) out.look = look;
  if (p.plain === true) out.plain = true;
  if (sid(p.active)) out.active = sid(p.active);
  const designs = (list: unknown[], max: number) => (list.map(x => {
    const o = obj(x);
    const id = o && sid(o.id);
    return o && id ? { id, name: txt(o.name, 24) || "Preset", look: cleanLook(o.look) } : null;
  }).filter(Boolean) as LookPreset[]).slice(0, max);
  if (Array.isArray(p.presets)) {
    const ps = designs(p.presets, MAX_PRESETS);
    if (ps.length) out.presets = ps;
  }
  if (Array.isArray(p.saved)) out.saved = designs(p.saved, MAX_SAVED);
  const bl = blinkieList(p.blinkies, MAX_BLINKIES);
  if (bl.length) out.blinkies = bl;
  if (Array.isArray(p.boxes)) {
    const bx = (p.boxes.map(cleanBoxDesign).filter(Boolean) as BoxDesign[]).slice(0, MAX_BOXES);
    if (bx.length) out.boxes = bx;
  }
  const r = obj(p.ring);
  if (r) {
    const style = oneOf(r.style, ["gradient", "glow", "neon", "gold"] as const);
    if (style) out.ring = {
      style,
      colors: Array.isArray(r.colors) ? (r.colors.map(hex).filter(Boolean) as string[]).slice(0, 4) : undefined,
      motion: oneOf(r.motion, ["still", "spin", "pulse"] as const),
      width: num(r.width, 2, 5),
    };
  }
  if (p.nameFx === true) out.nameFx = true;
  // The room pet (v1: `pet` at the top did both).
  const rp = obj(p.roomPet) ?? (!p.look ? obj(p.pet) : undefined);
  if (rp && typeof rp.kind === "string" && /^[a-z]{2,16}$/.test(rp.kind) && rp.on !== false) out.roomPet = { kind: rp.kind, on: true };
  if (Array.isArray(p.roomPets)) {
    const list = [...new Set(p.roomPets.filter((k): k is string => typeof k === "string" && /^[a-z]{2,16}$/.test(k)))].slice(0, 3);
    out.roomPets = list;
    delete out.roomPet;
  }
  if (p.badgeHidden === true) out.badgeHidden = true;
  if (p.petsOff === true) out.petsOff = true;
  return out;
}

/** A short random id for blinkies / presets. */
export const newId = () => Math.random().toString(36).slice(2, 10);

/** The pets of a room: the list (2026-12-01) or the one pet of the first format. */
export function roomPetsOf(p: ProPrefs | undefined | null): string[] {
  if (!p) return [];
  if (Array.isArray(p.roomPets)) return p.roomPets.slice(0, 3);
  return p.roomPet?.on !== false && p.roomPet?.kind ? [p.roomPet.kind] : [];
}

/** The pets that walk in the room: none while the Widgets switch is off. */
export function roomPetsShown(p: ProPrefs | undefined | null): string[] {
  return p?.petsOff ? [] : roomPetsOf(p);
}

/** The pets of a post: the list (2026-12-01) or the one pet of the first format. */
export function postPetsOf(look: PostLook | undefined | null): NonNullable<PostLook["pets"]> {
  if (!look) return [];
  if (look.pets) return look.pets.slice(0, MAX_POST_PETS);
  return look.pet ? [look.pet] : [];
}
