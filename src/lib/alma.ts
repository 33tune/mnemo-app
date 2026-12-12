"use client";
/**
 * Alma (v6, 2026-12-12) — lo que la app lee y hace en la base. Todo directo a Supabase (nada pasa por Vercel), sin
 * sondeos ni tiempo real. La base lleva una «libretita» por persona y por día (`alma_day`, la llenan triggers al
 * postear, dar like, visitar…): `alma_me()` / `alma_public()` solo suman esas ≤ 30 filas, así que son en vivo y livianas.
 * Mi Alma se vuelve a pedir al abrirla; la de otros queda 5 min en memoria. Los títulos junto al @ salen en tandas
 * (`alma_titles`, hasta 100 por llamada). Ver src/lib/almaGame.ts.
 */
import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { useUiFlags } from "@/lib/chatRooms";
import type { AlmaStats } from "@/lib/almaGame";

export type { AlmaStats };

export interface AlmaMe {
  stats: AlmaStats;
  /** Los números detrás de cada stat (últimos 30 días): posts, respuestas, personas, `in`/`out` (Reach)… */
  counts: Record<string, number>;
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
  /** Tus stats de hace ~1 semana (para las flechitas de sube/baja), o null si todavía no hay. */
  week: AlmaStats | null;
}

export interface AlmaPublic {
  stats: AlmaStats | null;
  title: string | null;
  pins: string[];
  /** Lo guardado tiene más de 1 hora: se muestra igual y se recalcula en segundo plano. */
  stale?: boolean;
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
  week: v.week && typeof v.week === "object" ? v.week : null,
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

// ── El Alma de otra persona (el dorso): al instante desde lo guardado; si es vieja, se recalcula detrás ──────────
const pub = new Map<string, { v: AlmaPublic | null; at: number }>();
const pubP = new Map<string, Promise<AlmaPublic | null>>();
const toPub = (data: unknown): AlmaPublic | null => {
  if (!data) return null;
  const v = data as Partial<AlmaPublic>;
  return { stats: v.stats ?? null, title: v.title ?? null, pins: Array.isArray(v.pins) ? v.pins : [], stale: !!v.stale };
};
/** Lo que ya se conoce de esa cuenta (para pintar sin esperar), o undefined. */
export const almaPublicCached = (userId: string) => pub.get(userId)?.v ?? undefined;

/** Lee el Alma de una cuenta (guardada 5 min en memoria). `onFresh` recibe la versión recalculada si estaba vieja. */
export function loadAlmaPublic(userId: string, onFresh?: (v: AlmaPublic) => void): Promise<AlmaPublic | null> {
  const c = pub.get(userId);
  if (c && Date.now() - c.at < REFRESH_MS) return Promise.resolve(c.v);
  const running = pubP.get(userId);
  if (running) return running;
  const p = Promise.resolve(db().rpc("alma_public", { p_user: userId })).then(({ data, error }) => {
    pubP.delete(userId);
    const v = error ? c?.v ?? null : toPub(data);
    pub.set(userId, { v, at: Date.now() });
    if (v?.stale) {
      void Promise.resolve(db().rpc("alma_refresh", { p_user: userId })).then(({ data: d }) => {
        const f = toPub(d);
        if (f) { pub.set(userId, { v: f, at: Date.now() }); onFresh?.(f); }
      }, () => undefined);
    }
    return v;
  }, () => { pubP.delete(userId); return c?.v ?? null; });
  pubP.set(userId, p);
  return p;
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
