"use client";
/**
 * Alma v2 (2026-12-11) — lo que la app lee y hace en la base. Todo directo a Supabase (nada pasa por Vercel) y sin
 * sondeos: `alma_me()` se lee al entrar a tu sala, al abrir Alma y al volver a la pestaña (como mucho cada 5 min, o
 * al abrir Alma). Los títulos junto al @ salen en tandas (`alma_titles`, hasta 100 por llamada) y quedan en memoria.
 * Ver supabase/migrations/20261211180000_alma_v2.sql y src/lib/almaGame.ts.
 */
import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { useUiFlags } from "@/lib/chatRooms";
import type { Mood, StatId } from "@/lib/almaGame";

export type AlmaStats = Record<StatId, number>;

export interface AlmaMe {
  started: true;
  /** Tu stat más alta (decide qué títulos llegan). */
  top: StatId;
  stats: AlmaStats;
  /** La stat más baja (Eco te avisa). */
  low: StatId;
  /** Cuántas stats están en `careMin` o más; con `careNeed` el día queda cuidado (`cared`) = 1 fragmento. */
  care: number;
  careNeed: number;
  careMin: number;
  cared: boolean;
  layer: number;
  frags: number;
  fragNeed: number | null;
  title: string | null;
  chosen: string | null;
  titles: string[];
  pending: string[] | null;
  powers: string[];
  equipped: string[];
  slots: number;
  vitrina: string[];
  vitMax: number;
  hand: string[] | null;
  pick: string | null;
  canReroll: boolean;
  pro: boolean;
  hint: string | null;
  mood: Mood;
  unseen: string[];
  day: string;
}
export interface AlmaNew { started: false }
export type AlmaState = AlmaMe | AlmaNew;

export interface AlmaPublic {
  top: StatId;
  stats: AlmaStats | null;
  layer: number;
  title: string | null;
  equipped: string[];
  vitrina: string[];
  titles_n: number;
  powers_n: number;
  fx: string[];
}
export interface AlmaBadge { title: string | null; powers: string[]; fx: string[] }

let sb: ReturnType<typeof createClient> | null = null;
const db = () => (sb ??= createClient());

/** ¿Se ve Alma? Solo admins hasta prender `alma_visible_all` (ui_flags). */
export function useAlmaOn(): boolean {
  return !!useUiFlags()?.alma;
}

// ── Mi Alma (un solo estado compartido por el orbe, el Dock y la ventana) ──────────────────────────────────────
const REFRESH_MS = 5 * 60_000;
let me: AlmaState | null = null;
let meAt = 0;
let meP: Promise<AlmaState | null> | null = null;
const meSubs = new Set<() => void>();
const emitMe = () => meSubs.forEach(f => f());
const setMe = (v: AlmaState | null) => { if (v) { me = v; meAt = Date.now(); emitMe(); } return me; };

export function loadAlmaMe(force = false): Promise<AlmaState | null> {
  if (meP) return meP;
  if (!force && me && Date.now() - meAt < REFRESH_MS) return Promise.resolve(me);
  meP = Promise.resolve(db().rpc("alma_me")).then(({ data, error }) => {
    meP = null;
    return error || !data ? me : setMe(data as AlmaState);
  }, () => { meP = null; return me; });
  return meP;
}

/** Mi Alma. `enabled` = Alma visible y con sesión. Vuelve a leer al volver a la pestaña (máx. cada 5 min). */
export function useAlmaMe(enabled: boolean): AlmaState | null {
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

async function act(fn: string, args?: Record<string, unknown>): Promise<AlmaState | null> {
  const { data, error } = await db().rpc(fn, args);
  if (error || !data) return null;
  return setMe(data as AlmaState);
}
/** Tras cambiar mi título o poderes, el chip se vuelve a pedir (se borran los guardados: es barato). */
const forgetMine = () => { badges.clear(); ver++; badgeSubs.forEach(f => f()); };

export const startAlma = () => act("alma_start", { p_senda: null });
export const chooseAlmaTitle = async (id: string) => { const r = await act("alma_choose", { p_title: id }); forgetMine(); return r; };
export const pickAlmaCard = (id: string) => act("alma_pick", { p_card: id });
export const rerollAlma = () => act("alma_reroll");

async function bool(fn: string, args: Record<string, unknown>, patch: Partial<AlmaMe>): Promise<boolean> {
  const { data, error } = await db().rpc(fn, args);
  if (error || !data) return false;
  if (me?.started) { me = { ...me, ...patch } as AlmaMe; emitMe(); }
  forgetMine();
  return true;
}
export const setAlmaTitle = (id: string | null) => bool("alma_set_title", { p_title: id }, { chosen: id, title: id === "-" ? null : id });
export const equipAlma = (ids: string[]) => bool("alma_equip", { p_ids: ids }, { equipped: ids });
export const setAlmaVitrina = (ids: string[]) => bool("alma_vitrina", { p_ids: ids }, { vitrina: ids });

export async function markAlmaSeen(ids: string[]): Promise<void> {
  if (!ids.length) return;
  if (me?.started) { me = { ...me, unseen: me.unseen.filter(x => !ids.includes(x)) }; emitMe(); }
  await db().rpc("alma_seen", { p_ids: ids }).then(() => undefined, () => undefined);
}

export async function loadAlmaPublic(userId: string): Promise<AlmaPublic | null> {
  const { data, error } = await db().rpc("alma_public", { p_user: userId });
  return error || !data ? null : (data as AlmaPublic);
}

// ── Título junto al @ (en tandas) ─────────────────────────────────────────────────────────────────────────────
const badges = new Map<string, AlmaBadge | null>();
const pending = new Set<string>();
const badgeSubs = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;
let ver = 0;

function flush() {
  timer = null;
  const ids = [...pending].slice(0, 100);
  ids.forEach(id => pending.delete(id));
  if (pending.size) timer = setTimeout(flush, 0);
  if (!ids.length) return;
  void Promise.resolve(db().rpc("alma_titles", { p_users: ids })).then(({ data }) => {
    for (const id of ids) badges.set(id, null);
    for (const r of (data ?? []) as { user_id: string; title: string | null; powers: string[] | null; fx: string[] | null }[]) {
      badges.set(r.user_id, { title: r.title, powers: r.powers ?? [], fx: r.fx ?? [] });
    }
    ver++; badgeSubs.forEach(f => f());
  }, () => { for (const id of ids) badges.set(id, null); });
}

/** Título y poderes de una cuenta, o null. Pide en tandas los que aún no conoce. */
export function useAlmaBadge(userId: string | null | undefined, enabled: boolean): AlmaBadge | null {
  const v = useSyncExternalStore(cb => { badgeSubs.add(cb); return () => { badgeSubs.delete(cb); }; }, () => ver, () => 0);
  useEffect(() => {
    if (!enabled || !userId || badges.has(userId) || pending.has(userId)) return;
    pending.add(userId);
    if (!timer) timer = setTimeout(flush, 40);
  }, [enabled, userId, v]);
  if (!enabled || !userId) return null;
  return badges.get(userId) ?? null;
}

// ── Sonido: un blip corto de radio vieja (sin archivos) ────────────────────────────────────────────────────────
let ctx: AudioContext | null = null;
export function almaBlip(kind: "blip" | "reveal" | "card" = "blip") {
  try {
    if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    const t = ctx.currentTime;
    const notes = kind === "reveal" ? [523.25, 659.25, 783.99, 1046.5] : kind === "card" ? [392, 587.33] : [880, 1320];
    notes.forEach((f, i) => {
      const o = ctx!.createOscillator(), g = ctx!.createGain();
      o.type = "square"; o.frequency.value = f;
      const s = t + i * (kind === "reveal" ? 0.09 : 0.06);
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.05, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.12);
      o.connect(g).connect(ctx!.destination); o.start(s); o.stop(s + 0.14);
    });
  } catch { /* sin sonido */ }
}
