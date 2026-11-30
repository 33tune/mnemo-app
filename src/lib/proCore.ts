/** myLand Pro — the pure part (types, limits, parsing): used by the server and the browser. */
export type ProTier = "pro" | "founder";

/** What a Pro member chose (prefs, saved with set_pro_prefs). All optional. */
export interface ProPrefs {
  box?: PostBox;
  /** The whole post (photo + name + bubble): its own box. */
  card?: PostBox;
  ring?: AvatarRing;
  /** Founder: the name in posts uses the card's name font / gradient. */
  nameFx?: boolean;
  pet?: { kind: string; on?: boolean };
  badgeHidden?: boolean;
}
export interface ProInfo { tier: ProTier; serial: number | null; prefs: ProPrefs }

/** The post box (Feed / walls). Kept small and cheap: no blur, one animated layer at most. */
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

/** Only known keys and safe values reach the CSS. */
export function cleanPrefs(raw: unknown): ProPrefs {
  const p = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: ProPrefs = {};
  out.box = cleanBox(p.box);
  out.card = cleanBox(p.card);
  if (!out.box) delete out.box;
  if (!out.card) delete out.card;
  const r = p.ring as Record<string, unknown> | undefined;
  if (r && typeof r === "object") {
    const style = oneOf(r.style, ["gradient", "glow", "neon", "gold"] as const);
    if (style) out.ring = {
      style,
      colors: Array.isArray(r.colors) ? (r.colors.map(hex).filter(Boolean) as string[]).slice(0, 4) : undefined,
      motion: oneOf(r.motion, ["still", "spin", "pulse"] as const),
      width: num(r.width, 2, 5),
    };
  }
  if (p.nameFx === true) out.nameFx = true;
  const pet = p.pet as Record<string, unknown> | undefined;
  if (pet && typeof pet.kind === "string" && /^[a-z]{2,16}$/.test(pet.kind)) out.pet = { kind: pet.kind, on: pet.on !== false };
  if (p.badgeHidden === true) out.badgeHidden = true;
  return out;
}


function cleanBox(raw: unknown): PostBox | undefined {
  const b = raw as Record<string, unknown> | undefined;
  if (!b || typeof b !== "object") return undefined;
  const bg = b.bg as Record<string, unknown> | undefined;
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
