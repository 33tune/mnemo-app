"use client";
/**
 * myLand Pro (2026-11-30). Who is Pro lives in the database (`pro_members`, written by hand / the payments later);
 * the app only reads it. Limits are enforced again by the database (post length, file count); the numbers here are
 * the friendly checks before trying.
 */
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { sessionUser } from "@/lib/supabase/sessionUser";
import { cleanPrefs, freeLimitsFor, isNewFreeAccount, limitsOf, proOf, type ProInfo, type ProPrefs, type ProTier } from "@/lib/proCore";
export * from "@/lib/proCore";

// ── My own Pro (one read per page, shared) ─────────────────────────────────────
let mine: ProInfo | null | undefined;
/** When my account was created (the starter limits of new accounts depend on it). */
let myCreatedAt: string | null = null;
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
      myCreatedAt = (user as { created_at?: string }).created_at ?? null;
      const { data } = await sb.from("pro_members").select("tier, serial, prefs, until").eq("user_id", user.id).maybeSingle();
      const until = (data as { until?: string | null } | null)?.until;
      return data && (!until || Date.parse(until) > Date.now()) ? proOf(data) : null;
    } catch { return null; }
  })().then(p => { mine = p; inflight = null; subs.forEach(f => f(p)); return p; });
  return inflight;
}
/** Current value without waiting (null until loaded / not Pro). */
export const myProNow = () => mine ?? null;
export const myLimits = () => (mine?.tier ? limitsOf(mine.tier) : freeLimitsFor(myCreatedAt));
/** A free account created after the paywall (2026-12-01): room music is Pro. */
export const musicLockedForMe = () => !mine?.tier && isNewFreeAccount(myCreatedAt);
/** Same accounts: text effects (animations) on new posts are Pro. */
export const effectsLockedForMe = musicLockedForMe;
/** A free account under the starter limits (3 / 3, no music). */
export const myNewFreeAccount = musicLockedForMe;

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

