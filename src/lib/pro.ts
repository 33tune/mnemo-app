"use client";
/**
 * myLand Pro (2026-11-30). Who is Pro lives in the database (`pro_members`, written by hand / the payments later);
 * the app only reads it. Limits are enforced again by the database (post length, file count); the numbers here are
 * the friendly checks before trying.
 */
import { bench } from "@/lib/devBench";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { sessionUser } from "@/lib/supabase/sessionUser";
import { cleanPrefs, freeLimitsFor, isNewFreeAccount, limitsOf, proOf, type ProInfo, type ProPrefs, type ProTier } from "@/lib/proCore";
import { isPremiumEraAccount } from "@/lib/premiumCore";
export * from "@/lib/proCore";
export * from "@/lib/premiumCore";

// ── My own Pro (one read per page, shared) ─────────────────────────────────────
let mine: ProInfo | null | undefined;
/** When my account was created (the starter limits of new accounts depend on it). */
let myCreatedAt: string | null = null;
/** myLand Premium (2026-12-10): my own row in premium_members (Pro includes Premium). */
let myPremiumRow = false;
const premiumSubs = new Set<(p: boolean) => void>();
let inflight: Promise<ProInfo | null> | null = null;
const subs = new Set<(p: ProInfo | null) => void>();
/** Whose plan the cache holds (null = signed out). 2026-12-16: the cache outlived a sign-up without a reload: a page
 * that read it signed out (a profile's wall, say) left myCreatedAt empty, so a brand-new account counted as an old one
 * and nothing Premium was locked in its editor. Now a different session reads again. */
let mineFor: string | null | undefined;
let authWatch = false;

function watchAuth() {
  if (authWatch || typeof window === "undefined") return;
  authWatch = true;
  createClient().auth.onAuthStateChange((_event, session) => {
    const uid = session?.user?.id ?? null;
    if (mineFor !== undefined && uid !== mineFor) void loadMyPro(true);
  });
}

export function loadMyPro(force = false): Promise<ProInfo | null> {
  watchAuth();
  if (!force && inflight) return inflight;
  if (!force && mine !== undefined) {
    // Cached: still mine only if the session is the same person (sign-up / login / logout without a reload).
    return sessionUser(createClient()).then(u => (u?.id ?? null) === mineFor ? mine ?? null : loadMyPro(true), () => mine ?? null);
  }
  inflight = (async () => {
    try {
      const sb = createClient();
      const user = await sessionUser(sb);
      // Nothing of a previous session stays: no date, no Premium row.
      mineFor = user?.id ?? null; myCreatedAt = null; myPremiumRow = false;
      if (!user) return null;
      myCreatedAt = (user as { created_at?: string }).created_at ?? null;
      const [{ data }, prem] = await Promise.all([
        sb.from("pro_members").select("tier, serial, prefs, until").eq("user_id", user.id).maybeSingle(),
        sb.from("premium_members").select("revoked_at").eq("user_id", user.id).maybeSingle(),
      ]);
      myPremiumRow = !!prem.data && !(prem.data as { revoked_at?: string | null }).revoked_at;
      const until = (data as { until?: string | null } | null)?.until;
      return data && (!until || Date.parse(until) > Date.now()) ? proOf(data) : null;
    } catch { return null; }
  })().then(p => {
    mine = p; inflight = null; subs.forEach(f => f(p));
    const prem = myPremiumNow(); premiumSubs.forEach(f => f(prem));
    return p;
  });
  return inflight;
}
/** Current value without waiting (null until loaded / not Pro). */
export const myProNow = () => mine ?? null;
/** When my account was created (null until loadMyPro answered). */
export const myCreatedAtNow = () => myCreatedAt;
/** What this account's room may hold. */
export const myKeepLimits = () => (mine?.tier ? limitsOf(mine.tier)
  // myLand Premium (2026-12-09): a new account without Premium has no stickers or room images; Premium = 3 / 3.
  : isPremiumEraAccount(myCreatedAt) ? { ...freeLimitsFor(myCreatedAt), images: myPremiumRow ? 3 : 0, stickers: myPremiumRow ? 3 : 0 }
  : freeLimitsFor(myCreatedAt));
/** Sin Premium no se agregan stickers ni imágenes, tampoco en las cuentas de antes (2026-12-28, pedido del usuario): lo que ya tienen se queda
 * (myKeepLimits), lo nuevo se paga. Solo cuando ya se leyó el plan. */
export const decoLockedForMe = () => mine !== undefined && !!myCreatedAt && !myPremiumNow();
/** An account from before Premium that keeps what it has. */
export const decoKeptForMe = () => decoLockedForMe() && !isPremiumEraAccount(myCreatedAt);
/** How much I may ADD up to. */
export const myLimits = () => (decoLockedForMe() ? { ...myKeepLimits(), images: 0, stickers: 0 } : myKeepLimits());
/** A free account created after the paywall (2026-12-01): room music is Pro. */
export const musicLockedForMe = () => !mine?.tier && isNewFreeAccount(myCreatedAt);
/** Am I Premium? (bought, gifted, or Pro, which includes it). */
export const myPremiumNow = () => !!mine?.tier || myPremiumRow;
/** An account of the Premium era (created from PREMIUM_FROM) without Premium: turning on an effect, adding a sticker
 * or an image, or a post design opens the Premium paywall and is not applied. */
export const premiumLockedForMe = () => isPremiumEraAccount(myCreatedAt) && !myPremiumNow();
/** Text effects (animations) on new posts: Premium for the accounts of the paywall (2026-12-01) and after. */
export const effectsLockedForMe = () => isNewFreeAccount(myCreatedAt) && !myPremiumNow();
/** The whole post design (font, color, bubble, size, animation) is Premium for the new accounts. */
export const postDesignLockedForMe = premiumLockedForMe;
/** A free account under the starter limits (3 / 3, no music). */
export const myNewFreeAccount = musicLockedForMe;

export function useMyPremium(): boolean | undefined {
  const [p, setP] = useState<boolean | undefined>(mine === undefined ? undefined : myPremiumNow());
  useEffect(() => {
    premiumSubs.add(setP);
    if (mine === undefined) loadMyPro(); else setP(myPremiumNow());
    return () => { premiumSubs.delete(setP); };
  }, []);
  return p;
}

// ── Who is Premium (the badge in Feed, Explorar, rooms and profiles) ───────────
let premList: Set<string> | null = null;
let premListAt = 0;
let premInflight: Promise<Set<string>> | null = null;
export function premiumList(): Promise<Set<string>> {
  if (premList && Date.now() - premListAt < 5 * 60_000) return Promise.resolve(premList);
  if (premInflight) return premInflight;
  premInflight = (async () => {
    const [prem, pro] = await Promise.all([createClient().rpc("premium_list"), proList()]);
    const s = new Set<string>(((prem.data ?? []) as { user_id: string }[]).map(r => r.user_id));
    for (const id of pro.keys()) s.add(id);
    premList = s; premListAt = Date.now(); premInflight = null;
    return s;
  })().catch(() => { premInflight = null; return premList ?? new Set<string>(); });
  return premInflight;
}
/** Is this account Premium? (cached list; undefined while loading). */
export function useIsPremium(userId: string | null | undefined): boolean | undefined {
  const [v, setV] = useState<boolean | undefined>(userId && premList ? premList.has(userId) : undefined);
  useEffect(() => {
    if (!userId) { setV(false); return; }
    let live = true;
    void premiumList().then(s => { if (live) setV(s.has(userId)); });
    return () => { live = false; };
  }, [userId]);
  return v;
}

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
  if (!bench.offline) {
    const { error } = await createClient().rpc("set_pro_prefs", { p: clean });
    if (error) return false;
  }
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


/** Dev harness only (/dev/pocket/live, 404 in production): sets THIS page's cached plan to test the UI. It grants
 * nothing: the editor's checks use the same cache, and the database checks again on publish (canvases guards). */
export function _devSetMyPlan(tier: "pro" | "founder" | null, premium: boolean, createdAt?: string, prefs?: ProPrefs) {
  if (createdAt) myCreatedAt = createdAt;
  mine = tier ? proOf({ tier, prefs }) : null; myPremiumRow = premium;
  subs.forEach(f => f(mine ?? null));
  const prem = myPremiumNow(); premiumSubs.forEach(f => f(prem));
}
