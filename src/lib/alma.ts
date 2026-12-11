"use client";
/**
 * Alma (MVP, 2026-12-11) — lo que la app lee de la base. Todo directo a Supabase (nada pasa por Vercel) y sin
 * sondeos: `alma_me()` se lee al entrar a tu sala, al abrir Alma y al volver a la pestaña (como mucho cada 5 min;
 * la base también guarda 5 min). Los títulos junto al @ salen en tandas (`alma_titles`, hasta 100 por llamada) y
 * quedan en memoria. Ver supabase/migrations/20261211120000_alma.sql.
 */
import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { useUiFlags } from "@/lib/chatRooms";
import { NO_TITLE } from "@/lib/almaCatalog";

export interface AlmaMe {
  title: string | null;
  chosen: string | null;
  layer: number;
  freq: number[];
  up: boolean[];
  interference: number;
  roles: string[];
  logros: string[];
  unseen: string[];
  next: string | null;
}
export interface AlmaPublic {
  title: string | null;
  layer: number;
  freq: number[];
  showcase: string[];
  logros: string[];
  roles_n: number;
}

let sb: ReturnType<typeof createClient> | null = null;
const db = () => (sb ??= createClient());

/** ¿Se ve Alma? Solo admins hasta prender `alma_visible_all` (ui_flags). */
export function useAlmaOn(): boolean {
  return !!useUiFlags()?.alma;
}

// ── Mi Alma (un solo estado compartido por el orbe, el Dock y la ventana) ──────────────────────────────────────
const REFRESH_MS = 5 * 60_000;
let me: AlmaMe | null = null;
let meAt = 0;
let meP: Promise<AlmaMe | null> | null = null;
const meSubs = new Set<() => void>();
const emitMe = () => meSubs.forEach(f => f());

export function loadAlmaMe(force = false): Promise<AlmaMe | null> {
  if (meP) return meP;
  if (!force && me && Date.now() - meAt < REFRESH_MS) return Promise.resolve(me);
  meP = Promise.resolve(db().rpc("alma_me")).then(({ data, error }) => {
    meP = null;
    if (error || !data) return me;
    me = data as AlmaMe; meAt = Date.now(); emitMe();
    return me;
  }, () => { meP = null; return me; });
  return meP;
}

/** Mi Alma. `enabled` = Alma visible y con sesión. Vuelve a leer al volver a la pestaña (máx. cada 5 min). */
export function useAlmaMe(enabled: boolean): AlmaMe | null {
  const v = useSyncExternalStore(cb => { meSubs.add(cb); return () => { meSubs.delete(cb); }; }, () => me, () => null);
  useEffect(() => {
    if (!enabled) return;
    void loadAlmaMe();
    const onVis = () => { if (document.visibilityState === "visible") void loadAlmaMe(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [enabled]);
  return enabled ? v : null;
}

export async function setAlmaTitle(id: string | null): Promise<boolean> {
  const { data, error } = await db().rpc("alma_set_title", { p_role: id });
  if (error || !data) return false;
  if (me) { me = { ...me, chosen: id, title: id ?? me.title }; emitMe(); }
  titles.delete(myId ?? "");
  return true;
}

export async function markAlmaSeen(ids: string[]): Promise<void> {
  if (!ids.length) return;
  if (me) { me = { ...me, unseen: me.unseen.filter(x => !ids.includes(x)) }; emitMe(); }
  await db().rpc("alma_seen", { p_ids: ids }).then(() => undefined, () => undefined);
}

export async function loadAlmaPublic(userId: string): Promise<AlmaPublic | null> {
  const { data, error } = await db().rpc("alma_public", { p_user: userId });
  return error || !data ? null : (data as AlmaPublic);
}

// ── Títulos junto al @ (en tandas) ────────────────────────────────────────────────────────────────────────────
let myId: string | null = null;
export const setAlmaViewer = (id: string | null) => { myId = id; };
const titles = new Map<string, string | null>();
const pending = new Set<string>();
const titleSubs = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;
let ver = 0;

function flushTitles() {
  timer = null;
  const ids = [...pending].slice(0, 100);
  ids.forEach(id => pending.delete(id));
  if (pending.size) timer = setTimeout(flushTitles, 0);
  if (!ids.length) return;
  void Promise.resolve(db().rpc("alma_titles", { p_users: ids })).then(({ data }) => {
    for (const id of ids) titles.set(id, null);
    for (const row of (data ?? []) as { user_id: string; title: string }[]) titles.set(row.user_id, row.title);
    ver++; titleSubs.forEach(f => f());
  }, () => { for (const id of ids) titles.set(id, null); });
}

/** El título (id de rol) de una cuenta, o null. Pide en tandas los que aún no conoce. */
export function useAlmaTitle(userId: string | null | undefined, enabled: boolean): string | null {
  useSyncExternalStore(cb => { titleSubs.add(cb); return () => { titleSubs.delete(cb); }; }, () => ver, () => 0);
  const own = !!userId && userId === myId && me ? (me.chosen === NO_TITLE ? null : me.title) : undefined;
  useEffect(() => {
    if (!enabled || !userId || titles.has(userId) || pending.has(userId)) return;
    pending.add(userId);
    if (!timer) timer = setTimeout(flushTitles, 40);
  }, [enabled, userId]);
  if (!enabled || !userId) return null;
  if (own !== undefined) return own;
  return titles.get(userId) ?? null;
}

// ── Sonido: un blip corto de radio vieja (sin archivos) ────────────────────────────────────────────────────────
let ctx: AudioContext | null = null;
export function almaBlip(kind: "blip" | "reveal" = "blip") {
  try {
    if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    const t = ctx.currentTime;
    const notes = kind === "reveal" ? [523.25, 659.25, 783.99, 1046.5] : [880, 1320];
    notes.forEach((f, i) => {
      const o = ctx!.createOscillator(), g = ctx!.createGain();
      o.type = "square"; o.frequency.value = f;
      const s = t + i * (kind === "reveal" ? 0.09 : 0.06);
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.05, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.12);
      o.connect(g).connect(ctx!.destination); o.start(s); o.stop(s + 0.14);
    });
  } catch { /* sin sonido */ }
}
