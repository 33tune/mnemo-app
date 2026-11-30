"use client";
/**
 * myLand Pro (2026-11-30). Who is Pro lives in the database (`pro_members`, written by hand / the payments later);
 * the app only reads it. Limits are enforced again by the database (post length, file count); the numbers here are
 * the friendly checks before trying.
 */
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { sessionUser } from "@/lib/supabase/sessionUser";

export type ProTier = "pro" | "founder";

/** What a Pro member chose (prefs, saved with set_pro_prefs). All optional. */
export interface ProPrefs {
  box?: PostBox;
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
  const b = p.box as Record<string, unknown> | undefined;
  if (b && typeof b === "object") {
    const bg = b.bg as Record<string, unknown> | undefined;
    out.box = {
      bg: bg ? { kind: oneOf(bg.kind, ["color", "gradient", "glass"] as const) ?? "color", color: hex(bg.color), to: hex(bg.to), angle: num(bg.angle, 0, 360) } : undefined,
      frame: oneOf(b.frame, ["none", "thin", "neon", "glow", "spin", "dashed"] as const),
      frameColor: hex(b.frameColor), frameColor2: hex(b.frameColor2),
      radius: num(b.radius, 0, 28),
      shape: oneOf(b.shape, ["bubble", "round", "square"] as const),
      shadow: b.shadow === true,
      fx: Array.isArray(b.fx) ? (b.fx.filter(x => ["breathe", "holo", "shine"].includes(x as string)) as PostBox["fx"]) : undefined,
    };
  }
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

// ── My own Pro (one read per page, shared) ─────────────────────────────────────
let mine: ProInfo | null | undefined;
let inflight: Promise<ProInfo | null> | null = null;
const subs = new Set<(p: ProInfo | null) => void>();

export function loadMyPro(force = false): Promise<ProInfo | null> {
  if (!force && mine !== undefined) return Promise.resolve(mine);
  if (!force && inflight) return inflight;
  inflight = (async () => {
    try {
      const sb = createClient();
      const user = await sessionUser(sb);
      if (!user) return null;
      const { data } = await sb.from("pro_members").select("tier, serial, prefs, until").eq("user_id", user.id).maybeSingle();
      const until = (data as { until?: string | null } | null)?.until;
      return data && (!until || Date.parse(until) > Date.now()) ? proOf(data) : null;
    } catch { return null; }
  })().then(p => { mine = p; inflight = null; subs.forEach(f => f(p)); return p; });
  return inflight;
}
/** Current value without waiting (null until loaded / not Pro). */
export const myProNow = () => mine ?? null;
export const myLimits = () => limitsOf(mine?.tier);

export function useMyPro(): ProInfo | null | undefined {
  const [p, setP] = useState<ProInfo | null | undefined>(mine);
  useEffect(() => {
    subs.add(setP);
    if (mine === undefined) loadMyPro(); else setP(mine);
    return () => { subs.delete(setP); };
  }, []);
  return p;
}

/** Save my prefs (the database checks I am Pro). Updates every screen at once. */
export async function saveMyProPrefs(prefs: ProPrefs): Promise<boolean> {
  const clean = cleanPrefs(prefs);
  const { error } = await createClient().rpc("set_pro_prefs", { p: clean });
  if (error) return false;
  if (mine) { mine = { ...mine, prefs: clean }; subs.forEach(f => f(mine!)); }
  return true;
}

// ── Who is Pro (Explorar frames, badges where no author row exists) ───────────
let list: Map<string, { tier: ProTier; serial: number | null }> | null = null;
let listAt = 0;
export async function proList(): Promise<Map<string, { tier: ProTier; serial: number | null }>> {
  if (list && Date.now() - listAt < 5 * 60_000) return list;
  const { data } = await createClient().rpc("pro_list");
  list = new Map(((data ?? []) as { user_id: string; tier: ProTier; serial: number | null }[]).map(r => [r.user_id, { tier: r.tier, serial: r.serial }]));
  listAt = Date.now();
  return list;
}
