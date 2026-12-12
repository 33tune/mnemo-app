"use client";
/**
 * Alma v4 (2026-12-12) — lo que la app lee y hace en la base. Todo directo a Supabase (nada pasa por Vercel) y sin
 * sondeos: `alma_me()` se lee al abrir Alma o tu dorso (como mucho cada 5 min). Las stats las calcula la base y las
 * guarda 1 hora; las de otra persona (`alma_public`) se recalculan solo si alguien la mira y tienen más de 1 hora.
 * Los títulos junto al @ salen en tandas (`alma_titles`, hasta 100 por llamada) y quedan en memoria.
 * Ver src/lib/almaGame.ts.
 */
import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { useUiFlags } from "@/lib/chatRooms";
import type { AlmaStats } from "@/lib/almaGame";

export type { AlmaStats };

export interface AlmaMe {
  stats: AlmaStats;
  /** Lo que mide cada stat, en números (últimos 30 días): «12 posts», «340 visitas»… */
  counts: Partial<Record<keyof AlmaStats, number>>;
  /** Tu huella de meses anteriores (la más vieja primero), para «Cómo fue cambiando». */
  history: { month: string; stats: AlmaStats }[];
  /** Títulos ganados (para siempre). */
  titles: string[];
  /** Progreso de los que faltan: id → cuánto llevas (la meta está en el catálogo). */
  progress: Record<string, number>;
  /** El que se ve al lado de tu @ (null = ninguno). */
  title: string | null;
  /** Los que expones en el dorso de tu card. */
  pins: string[];
  pinMax: number;
  /** Títulos nuevos que todavía no viste. */
  unseen: string[];
}

export interface AlmaPublic {
  stats: AlmaStats | null;
  title: string | null;
  pins: string[];
}

let sb: ReturnType<typeof createClient> | null = null;
const db = () => (sb ??= createClient());

/** ¿Se ve Alma? Solo admins hasta prender `alma_visible_all` (ui_flags). */
export function useAlmaOn(): boolean {
  return !!useUiFlags()?.alma;
}

// ── Mi Alma (un solo estado compartido por el Dock, la ventana y tu dorso) ────────────────────────────────────
const REFRESH_MS = 5 * 60_000;
let me: AlmaMe | null = null;
let meAt = 0;
let meP: Promise<AlmaMe | null> | null = null;
const meSubs = new Set<() => void>();
const emitMe = () => meSubs.forEach(f => f());
/** Lo que vuelve de la base, con todo lo que falte en vacío (la base y la app pueden estar en versiones distintas). */
const norm = (v: Partial<AlmaMe>): AlmaMe => ({
  stats: (v.stats ?? {}) as AlmaStats, counts: v.counts ?? {}, history: Array.isArray(v.history) ? v.history : [],
  titles: v.titles ?? [], progress: v.progress ?? {}, title: v.title ?? null, pins: Array.isArray(v.pins) ? v.pins : [],
  pinMax: v.pinMax ?? 3, unseen: Array.isArray(v.unseen) ? v.unseen : [],
});
const setMe = (v: Partial<AlmaMe> | null) => { if (v) { me = norm(v); meAt = Date.now(); emitMe(); } return me; };

export function loadAlmaMe(force = false): Promise<AlmaMe | null> {
  if (meP) return meP;
  if (!force && me && Date.now() - meAt < REFRESH_MS) return Promise.resolve(me);
  meP = Promise.resolve(db().rpc("alma_me")).then(({ data, error }) => {
    meP = null;
    return error || !data ? me : setMe(data as AlmaMe);
  }, () => { meP = null; return me; });
  return meP;
}

/** Mi Alma. `enabled` = Alma visible y con sesión. */
export function useAlmaMe(enabled: boolean): AlmaMe | null {
  const v = useSyncExternalStore(cb => { meSubs.add(cb); return () => { meSubs.delete(cb); }; }, () => me, () => null);
  useEffect(() => { if (enabled) void loadAlmaMe(); }, [enabled]);
  return enabled ? v : null;
}

/** Tras cambiar mi título, el chip se vuelve a pedir (se borran los guardados: es barato). */
const forgetMine = () => { badges.clear(); ver++; badgeSubs.forEach(f => f()); };

async function save(fn: string, args: Record<string, unknown>, patch: Partial<AlmaMe>): Promise<boolean> {
  const prev = me;
  if (me) { me = { ...me, ...patch }; emitMe(); }
  const { data, error } = await db().rpc(fn, args);
  if (error || !data) { me = prev; emitMe(); return false; }
  forgetMine();
  return true;
}
/** El título al lado de tu @ (null = ninguno). */
export const setAlmaTitle = (id: string | null) => save("alma_set_title", { p_title: id }, { title: id });
/** Los títulos que expones en tu dorso (en orden). */
export const setAlmaPins = (ids: string[]) => save("alma_set_pins", { p_ids: ids }, { pins: ids });

export async function markAlmaSeen(ids: string[]): Promise<void> {
  if (!ids.length) return;
  if (me) { me = { ...me, unseen: me.unseen.filter(x => !ids.includes(x)) }; emitMe(); }
  await db().rpc("alma_seen", { p_ids: ids }).then(() => undefined, () => undefined);
}

export async function loadAlmaPublic(userId: string): Promise<AlmaPublic | null> {
  const { data, error } = await db().rpc("alma_public", { p_user: userId });
  if (error || !data) return null;
  const v = data as Partial<AlmaPublic>;
  return { stats: v.stats ?? null, title: v.title ?? null, pins: Array.isArray(v.pins) ? v.pins : [] };
}

// ── Título junto al @ (en tandas) ─────────────────────────────────────────────────────────────────────────────
const badges = new Map<string, string | null>();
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
    for (const r of (data ?? []) as { user_id: string; title: string | null }[]) badges.set(r.user_id, r.title);
    ver++; badgeSubs.forEach(f => f());
  }, () => { for (const id of ids) badges.set(id, null); });
}

/** El título de una cuenta, o null. Pide en tandas los que aún no conoce. */
export function useAlmaBadge(userId: string | null | undefined, enabled: boolean): string | null {
  const v = useSyncExternalStore(cb => { badgeSubs.add(cb); return () => { badgeSubs.delete(cb); }; }, () => ver, () => 0);
  useEffect(() => {
    if (!enabled || !userId || badges.has(userId) || pending.has(userId)) return;
    pending.add(userId);
    if (!timer) timer = setTimeout(flush, 40);
  }, [enabled, userId, v]);
  if (!enabled || !userId) return null;
  return badges.get(userId) ?? null;
}

/** Abrir tu Alma desde cualquier lado (tu dorso, el Dock): CanvasBoard escucha este evento. */
export const ALMA_OPEN_EVENT = "ml:alma-open";
export const openAlma = (tab?: "stats" | "titles") => { if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(ALMA_OPEN_EVENT, { detail: tab })); };
