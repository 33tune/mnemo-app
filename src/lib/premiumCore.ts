/**
 * myLand Premium (2026-12-10, docs/premium/PLAN.md): pago único de por vida. Pure logic, shared by the editor, the
 * paywall and the tests. The database decides the same thing again (`_room_limits`, `_trim_room_to`,
 * `_post_style_for` in supabase/migrations/20261210120000_premium.sql): keep both in step.
 *
 * Accounts created from PREMIUM_FROM publish without card effects, stickers, room images and post design unless they
 * are Premium (or Pro, which includes it). Older accounts keep what they had ("una card guardada no cambia sola").
 * Everyone can try everything in their own editor: only the published copy is trimmed.
 */

import { PREMIUM_USD_SHOWN } from "./payProvider";

/** Same moment as public._premium_from() in the database. */
export const PREMIUM_FROM = Date.parse("2026-12-09T22:40:00Z");
export const isPremiumEraAccount = (createdAt: string | null | undefined) => !!createdAt && Date.parse(createdAt) >= PREMIUM_FROM;

/** What a Premium account (without Pro) may publish. */
export const PREMIUM_PUBLISH = { images: 3, stickers: 3 } as const;
/** Saved post designs with Premium. */
export const PREMIUM_DESIGNS = 2;

/** Card effects that are Premium (Tarjeta › Efectos). Background, border, shadow, glow and text stay free. */
export const PREMIUM_FX_KEYS = ["holo", "glare", "edge", "glitter", "strass", "dust", "aura", "motion", "animations",
  "interactions", "depth", "entrance", "retro", "paused"] as const;
export type PremiumFxKey = typeof PREMIUM_FX_KEYS[number];

const FX_LABELS: Partial<Record<PremiumFxKey, string>> = {
  holo: "Holo", glare: "Reflejo", edge: "Canto", glitter: "Glitter", strass: "Strass", dust: "Polvo", aura: "Aura",
  motion: "Animaciones", animations: "Animaciones", interactions: "Al tocar", depth: "Profundidad", entrance: "Entrada",
  retro: "Retro",
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

/** Is an effect value actually doing something? (`{ enabled: false }` and empty objects are off.) */
function fxOn(v: unknown): boolean {
  if (v == null || v === false) return false;
  if (!isObj(v)) return true;
  if (v.enabled === false) return false;
  if ("enabled" in v) return v.enabled === true;
  return Object.values(v).some(x => x === true || (isObj(x) && fxOn(x)) || (typeof x === "string" && x !== "none" && x !== ""));
}

/** The Premium effects a card uses, as labels for the "Tu card usa cosas Premium" bar (no repeats). */
export function premiumFxUsed(effects: unknown): string[] {
  if (!isObj(effects)) return [];
  const out: string[] = [];
  for (const k of PREMIUM_FX_KEYS) {
    if (k === "paused") continue;
    const label = FX_LABELS[k];
    if (label && fxOn(effects[k]) && !out.includes(label)) out.push(label);
  }
  return out;
}

export interface PremiumUse { fx: string[]; stickers: number; images: number; music: boolean }

/** Everything in a room that a non-Premium account of the new era can't publish. */
export function premiumUse(room: { profiles?: unknown[]; images?: unknown[]; spaceMusic?: unknown } | null | undefined): PremiumUse {
  const p0 = isObj(room?.profiles?.[0]) ? (room!.profiles![0] as Obj) : null;
  return {
    fx: premiumFxUsed(p0?.effects),
    stickers: Array.isArray(p0?.stickers) ? (p0!.stickers as unknown[]).length : 0,
    images: Array.isArray(room?.images) ? room!.images!.length : 0,
    music: isObj(room?.spaceMusic) && typeof (room!.spaceMusic as Obj).url === "string",
  };
}
export const usesPremium = (u: PremiumUse) => u.fx.length > 0 || u.stickers > 0 || u.images > 0;

/** The chips of the bar: "Holo", "Glitter", "2 stickers", "1 imagen". */
export function premiumChips(u: PremiumUse): string[] {
  const out = [...u.fx];
  if (u.stickers) out.push(u.stickers === 1 ? "1 sticker" : `${u.stickers} stickers`);
  if (u.images) out.push(u.images === 1 ? "1 imagen" : `${u.images} imágenes`);
  return out;
}

/** A card's effects without the Premium ones («Publicar sin ellas»). */
export function stripPremiumFx<T>(effects: T): T {
  if (!isObj(effects)) return effects;
  const out: Obj = { ...effects };
  for (const k of PREMIUM_FX_KEYS) delete out[k];
  return out as T;
}

/** A post style without design (a non-Premium account of the new era): the database stores none either. */
export const postStyleLocked = (eraAccount: boolean, premium: boolean) => eraAccount && !premium;

/** Who sees the verified badge: Premium (Pro and Fundador include it). Free verification stays as the anti-spam
 * filter for likes, favorites and walls, but doesn't show. */
export const showsBadge = (premium: boolean, proTier: string | null | undefined) => premium || !!proTier;

/** Price shown (Paddle adds tax). Keep in step with Paddle and src/lib/paddle.ts. 2026-12-15: 4,99 with the Creem
 * test flag (payProvider.ts). */
export const PREMIUM_USD = PREMIUM_USD_SHOWN;
export const premiumPriceLabel = (lang: "es" | "en" = "es") => (lang === "es" ? PREMIUM_USD.toFixed(2).replace(".", ",") : PREMIUM_USD.toFixed(2));
