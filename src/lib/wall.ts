/**
 * Muro (2026-11-25) — PURE: post shape, the per-post style (font, colors, size),
 * limits and messages. Data: `comments` + `comment_likes` (supabase/migrations/
 * 20261125000000_wall.sql). A post lives on someone's wall (the back of their
 * card) and carries the style its AUTHOR picked when writing it.
 */
import { postFontCss } from "@/lib/postFonts";
import { CANVAS_FONTS, getFontStyle } from "@/lib/fontList";

export const POST_MAX = 280;
export const WALL_PAGE = 20;

/** Text animations a post can have (names stored as is; same list as clean_post_style). */
export type PostFx = "glow" | "shimmer" | "rainbow" | "bounce" | "wave" | "shake";
export const POST_FX: readonly PostFx[] = ["glow", "shimmer", "rainbow", "bounce", "wave", "shake"];
export interface PostStyle { font?: string; color?: string; bg?: string; size?: 12 | 15 | 18; fx?: PostFx;
  /** Marked words (postMarks.ts): of this post only, never of a saved style. */
  m?: import("@/lib/postMarks").PostMark[] }
export interface PostAuthor {
  id: string; handle: string; name: string; photo: string | null; pfpRadius: string; bg: string; nameColor: string;
  /** myLand Pro (2026-11-30): tier, Founder number and their choices (box, ring, name). */
  pro?: import("@/lib/proCore").ProInfo | null;
  /** The card's name look (font, gradient / color) — Founders show their @ with it. */
  nameStyle?: { font?: string; colors?: string[]; color?: string };
  /** myLand Premium (2026-12-10): the lime verified badge (Pro / Fundador show their own). */
  premium?: boolean;
  /** Insignias (2026-12-28): los dibujos que eligió, en orden (lib/badges). Con esto, las de Premium y Pro de antes no salen. */
  badges?: string[];
  /** El marco por invitar de sus posts: su nivel, 2 a 6 (lib/badges.ts › frameOf). */
  fire?: number;
}
export interface WallPost {
  id: string;
  wallOwner: string;
  wallHandle?: string;
  parentId: string | null;
  body: string;
  style: PostStyle | null;
  createdAt: string;
  author: PostAuthor;
  likes: number;
  replies: number;
  liked: boolean;
  pinned?: boolean;
  /** Recursos (2026-11-28): how many people reposted it, and whether I did. */
  reposts?: number;
  reposted?: boolean;
  /** Shown on a wall because the wall's owner reposted it (not written there). */
  repost?: { id: string; at: string };
  /** Feed v3 (2026-11-28): a fragment (sticker / room image) the post shows big. Only a reference. */
  attach?: PostAttach;
  /** Portada (2026-12-26): in a list the piece shows only the title and the picture ("" = only the picture); there `body` is only how it starts (postText.ts brings the rest when it opens). */
  title?: string;
  /** Minutes to read the whole text (only a titled post in a list: its `body` is cut). */
  readMin?: number;
}
export interface PostAttach { ownerId: string; key: string; src: string; ownerHandle?: string; kind: "sticker" | "image";
  /** The owner deleted it: the post shows "Imagen borrada". */
  gone?: boolean }
/** Where a post sits in its wall's order (a repost: when it was reposted). */
export const postSortAt = (p: WallPost): string => p.repost?.at ?? p.createdAt;
export interface ActivityItem {
  kind: "wall" | "reply" | "mention" | "like" | "favorite" | "repost" | "rcomment" | "rlike" | "invite"; postId: string; wallHandle: string; body: string; at: string; actor: PostAuthor;
  /** "favorite" (2026-11-26): I already gave them a favorite back. */
  mutual?: boolean;
  /** repost of a resource / comment or like on a resource: its picture. */
  src?: string;
}

/** Fonts offered when writing (a short, legible set; any card font is accepted). */
export const POST_FONTS = ["DM Sans", "Poppins", "Space Mono", "Playfair Display", "Comic Sans MS", "Dancing Script", "Bebas Neue", "Pacifico", "Courier New", "Impact", "Great Vibes", "Quicksand"]
  .filter(k => CANVAS_FONTS.some(f => f.key === k));
export const POST_COLORS = ["#ffffff", "#111114", "#ff4f94", "#ff3b30", "#ff9f0a", "#ffd60a", "#c6ff3a", "#34c759", "#5ac8fa", "#3d5afe", "#af52de", "#8e8e93"];
export const POST_BGS = ["#16141c", "#000000", "#ffffff", "#ffe1ee", "#3a0a1a", "#3b0000", "#3a2600", "#13300f", "#0a2a3a", "#0d1440", "#2a0a3a", "#2c2c2e"];
/**
 * Colores para todos (2026-12-26, pedido del usuario): a free account picks its box and its letters from here; any other color is
 * Premium. The database lets through exactly these (20261226130000_free_post_colors.sql).
 */
export const FREE_BGS = ["#1c1c1e", "#000000", "#f4f1ea", "#e8cf86", "#d68b52", "#9c2f2a", "#e8bfc8", "#b7a4d4", "#2c4478", "#b9cfdd", "#2b3f31", "#a8b68a"];
export const FREE_COLORS = ["#ffffff", "#111114", "#f0d791", "#e8a06c", "#e59ab0", "#7a2340", "#a9cbe2", "#c5d3a0"];
/** That migration is in the database since 2026-12-26: turning this off hides the palette again. */
export const FREE_COLORS_ON = true;
/**
 * Post con título (2026-12-26). 20261226140000_post_titles.sql is in the database since that day. Off = nothing asks for the title and
 * Publicar does not offer it.
 */
export const TITLES_ON = true;
export const TITLE_MAX = 80;
/** What goes out of a titled post: the database asks for some text or a picture, so a title alone goes as its text too (`storyOf` takes it away again). */
export const titledBody = (title: string, body: string, attach: boolean): string => body.trim() || (attach ? "" : title);
/** What a titled post says inside, apart from its title. */
export const storyOf = (title: string, body: string): string => (body.trim().replace(/\s+/g, " ") === title.trim() ? "" : body.trim());
/** The text under a title, for everybody (the database takes up to 3.000, and 90 for the title). */
export const LONG_MAX = 600;
/** What of a style a free account can publish. */
export function freeStyleOf(s?: PostStyle | null): PostStyle {
  const bg = s?.bg?.toLowerCase(), color = s?.color?.toLowerCase();
  return { ...(bg && FREE_BGS.includes(bg) ? { bg } : null), ...(color && FREE_COLORS.includes(color) ? { color } : null) };
}
/** Does it carry something only Premium can publish? */
export const styleNeedsPremium = (s?: PostStyle | null): boolean => !sameStyle(cleanPostStyle(s), FREE_COLORS_ON ? freeStyleOf(s) : {});
/** A box color, with letters that read on it: the ones chosen when they do, black or white when not. */
export const withBoxColor = (s: PostStyle, bg: string): PostStyle => ({ ...s, bg, color: readableOn(s.color ?? DEFAULT_POST_STYLE.color, bg) });
export const POST_SIZES = [12, 15, 18] as const;
export const DEFAULT_POST_STYLE: Required<Omit<PostStyle, "fx" | "m">> = { font: "DM Sans", color: "#ffffff", bg: "#000000", size: 15 };
export type ResolvedPostStyle = Required<Omit<PostStyle, "fx" | "m">> & { fx?: PostFx };

const HEX = /^#[0-9a-f]{6}$/i;
/** Only what the database accepts (same rules as clean_post_style). */
export function cleanPostStyle(s?: PostStyle | null): PostStyle {
  const out: PostStyle = {};
  if (s?.font && /^[A-Za-z0-9 ]{1,40}$/.test(s.font)) out.font = s.font;
  if (s?.color && HEX.test(s.color)) out.color = s.color;
  if (s?.bg && HEX.test(s.bg)) out.bg = s.bg;
  if (s?.size === 12 || s?.size === 15 || s?.size === 18) out.size = s.size;
  if (s?.fx && (POST_FX as readonly string[]).includes(s.fx)) out.fx = s.fx;
  return out;
}
/** A post's look: its own style, else black with white letters (2026-12-27, pedido del usuario: it took the colors of the
 * author's card, and a Feed where nobody had chosen anything was too colorful). */
export function resolvePostStyle(s: PostStyle | null | undefined, light = false): ResolvedPostStyle {
  const c = cleanPostStyle(s);
  // The Feed in light (2026-12-28): what nobody chose goes white with dark letters; what was chosen stays.
  const plain = light && !c.bg;
  const bg = c.bg ?? (plain ? "#ffffff" : DEFAULT_POST_STYLE.bg);
  const color = c.color ?? (plain ? "#17181c" : DEFAULT_POST_STYLE.color);
  return {
    font: c.font ?? DEFAULT_POST_STYLE.font,
    // Contraste automático: text that would not read on its bubble turns black or white.
    color: readableOn(color, bg),
    bg,
    size: c.size ?? DEFAULT_POST_STYLE.size,
    ...(c.fx ? { fx: c.fx } : {}),
  };
}

// ── Contrast (WCAG relative luminance) ───────────────────────────────────────
function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export function contrast(a: string, b: string): number {
  if (!HEX.test(a) || !HEX.test(b)) return 21;
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** The color itself when it reads on `bg` (≥ 3:1), else black or white — whichever reads better. */
export function readableOn(color: string, bg: string): string {
  if (contrast(color, bg) >= 3) return color;
  return contrast("#ffffff", bg) >= contrast("#111114", bg) ? "#ffffff" : "#111114";
}
/** A bubble that melts into the wall gets a thin outline. */
export function bubbleNeedsEdge(bubble: string, wall: string): boolean {
  return contrast(bubble, wall) < 1.35;
}
export function postFontFamily(font: string): string { return postFontCss(font) ?? getFontStyle(font); }
export function sameStyle(a: PostStyle, b: PostStyle): boolean {
  const x = cleanPostStyle(a), y = cleanPostStyle(b);
  return x.font === y.font && x.color === y.color && x.bg === y.bg && x.size === y.size && x.fx === y.fx;
}
/** Readable text on a color (for icons over a post's bubble). */
export function inkOn(hex: string): string {
  if (!HEX.test(hex)) return "#fff";
  const n = parseInt(hex.slice(1), 16); const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? "#111114" : "#ffffff";
}
export function postLength(s: string): number { return Array.from(s.trim()).length; }

/** Error code from post_wall → what the person reads (short). */
export function wallError(msg: string | undefined): string {
  if (!msg) return "No se pudo enviar.";
  if (msg.includes("verify_required")) return "Verifica tu cuenta para escribir.";
  if (msg.includes("too_fast")) return "Más despacio: prueba en un ratito.";
  if (msg.includes("comments_off")) return "Este muro está cerrado.";
  if (msg.includes("blocked")) return "No puedes escribir en este muro.";
  if (msg.includes("not_signed_in")) return "Inicia sesión para escribir.";
  if (msg.includes("bad_length")) return "Ese post es demasiado largo.";
  if (msg.includes("unavailable") || msg.includes("bad_attach")) return "Esa imagen ya no está disponible. Quítala o elige otra.";
  return "No se pudo enviar.";
}

// ── The wall's look (the back of the card) ───────────────────────────────────
import type { CardEffects, ProfileCardData } from "@/types";
import { getProfileCardEffects } from "@/lib/profileCardEffects";
import { cardBaseColor } from "@/lib/cardColors";
import { COMMENTS_DEFAULTS, COMMENTS_RADIUS } from "@/lib/comments";

export type WallBgMode = "card" | "own";
export type WallFxMode = "card" | "none" | "own";
export interface WallLook {
  bgMode: WallBgMode; fxMode: WallFxMode;
  /** The back's background color (for contrast: texts and bubbles). */
  bg: string; bgImage: string | null;
  radius: number; color: string; accent: string; font: string;
}
/** The wall's fixed size (design px): the same for every card, small or wide. */
export const WALL_W = 380;
export const WALL_H = 600;

const toHex = (c: unknown): string | null => {
  if (typeof c !== "string") return null;
  if (HEX.test(c)) return c;
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?/i.exec(c);
  if (!m) return null;
  // A see-through card (glass, 5 % white…) says nothing about a solid wall.
  if (m[4] !== undefined && parseFloat(m[4]) < 0.5) return null;
  return "#" + [m[1], m[2], m[3]].map(v => Math.max(0, Math.min(255, +v)).toString(16).padStart(2, "0")).join("");
};
const clampN = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const httpImg = (v: unknown) => (typeof v === "string" && /^https?:\/\//.test(v) ? v : null);

/** The modes, also reading what the first wall (2026-11-25) stored. */
export function wallModes(card: ProfileCardData): { bgMode: WallBgMode; fxMode: WallFxMode } {
  const s = card.commentsBox;
  return {
    bgMode: s?.bgMode ?? (s?.bg || s?.bgImage ? "own" : "card"),
    fxMode: s?.fxMode ?? (s?.fx === false ? "none" : "card"),
  };
}

/** The back's own background (wallEffects), with the first wall's fields underneath. */
export function wallOwnBg(card: ProfileCardData): Pick<CardEffects, "bg" | "gradient"> {
  const own = card.wallEffects, s = card.commentsBox;
  return {
    bg: { ...(s?.bg ? { color: s.bg } : {}), ...(s?.bgImage ? { image: s.bgImage, imageMode: "cover" as const } : {}),
      ...(typeof s?.opacity === "number" ? { opacity: s.opacity } : {}), ...own?.bg },
    gradient: own?.gradient,
  };
}

/** What the back renders: the card's effects, none, or its own — and the card's background or its own. */
export function wallBackEffects(card: ProfileCardData, o: { lite?: boolean } = {}): CardEffects {
  const { bgMode, fxMode } = wallModes(card);
  const cardFx = getProfileCardEffects(card);
  const { bg: _b, gradient: _g, entrance: _e, ...ownRest } = card.wallEffects ?? {};
  const base: CardEffects = fxMode === "card" ? { ...cardFx } : fxMode === "own" ? { ...ownRest } : { border: { width: 0 } };
  const bgPart = bgMode === "own" ? wallOwnBg(card) : { bg: cardFx.bg, gradient: cardFx.gradient };
  const look = resolveWallLook(card);
  // Phones (lite): the same look without the heavy layers (holo, glitter,
  // strass, dust, aura, retro, motion, floating, tilt) — iPhones reload the
  // page when a second full set of them is drawn next to the card.
  const kept: CardEffects = o.lite
    ? { border: base.border, shadow: base.shadow, glow: base.glow ? { ...base.glow, animation: undefined } : undefined, edge: base.edge }
    : base;
  return {
    ...kept,
    bg: { ...bgPart.bg, ...(bgPart.bg?.image ? { imageMode: "cover" as const } : {}), ...(o.lite ? { blur: 0, glass: false } : {}) },
    gradient: bgPart.gradient,
    border: { ...kept.border, radius: look.radius },
    entrance: undefined,
  };
}

/** The owner's choices first, else what the card itself looks like. */
export function resolveWallLook(card: ProfileCardData): WallLook {
  const s = card.commentsBox;
  const { bgMode, fxMode } = wallModes(card);
  const fx = getProfileCardEffects(card);
  const bgSrc = bgMode === "own" ? wallOwnBg(card) : { bg: fx.bg, gradient: fx.gradient };
  const gradFirst = bgSrc.gradient?.from;
  const cardRad = typeof fx.border?.radius === "number" ? fx.border.radius : card.borderRadius;
  return {
    bgMode, fxMode,
    font: s?.font && /^[A-Za-z0-9 ]{1,40}$/.test(s.font) ? s.font : "DM Sans",
    bg: toHex(bgSrc.bg?.color) ?? toHex(gradFirst) ?? (bgMode === "card" ? toHex(fx.bg?.color) : null) ?? COMMENTS_DEFAULTS.bg,
    bgImage: httpImg(bgSrc.bg?.image),
    radius: clampN(typeof s?.radius === "number" ? s.radius : typeof cardRad === "number" ? cardRad : COMMENTS_DEFAULTS.radius, COMMENTS_RADIUS.min, COMMENTS_RADIUS.max),
    color: (s?.color && HEX.test(s.color) ? s.color : null) ?? toHex(cardBaseColor(card, fx)) ?? COMMENTS_DEFAULTS.color,
    accent: (s?.accent && HEX.test(s.accent) ? s.accent : null) ?? COMMENTS_DEFAULTS.accent,
  };
}
export const wallShown = (card?: ProfileCardData | null): boolean => !!card && !card.commentsBox?.hidden;
