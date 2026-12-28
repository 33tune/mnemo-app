"use client";
/**
 * «Guardados» (2026-12-28): the pictures of other people's posts I keep, to look at or to use in a post. Nothing is copied: what is
 * kept is a reference (whose it is, its key, its address), so when its owner deletes it, it is gone here too.
 * One private row in `canvases` per person (type 'mysaved', is_public = false: only its owner can read it), apart from the
 * boards' row so saving one never touches the other. Read the first time it is needed, once per visit.
 */
import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { bench } from "@/lib/devBench";
import { newId } from "@/lib/myBoard";
import type { PostAttach } from "@/lib/wall";

export interface SavedPic { id: string; /** Whose, its key in a post and its address. */ o: string; k: string; src: string; /** Their @, as it was. */ h?: string; at: number }
/** Past this, the oldest one goes. */
export const MAX_SAVED_PICS = 120;
/** Posting a photo I kept, or one I reposted, with «Foto de @x»: the database takes it since the migration 20261228160000_reuse_pics.sql. */
export const REUSE_ON = false;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEY = /^((st|im):[A-Za-z0-9_-]{1,64}|bd:[a-z0-9]{6,24}-[a-z0-9]{6,24}|pi:[0-9a-f-]{36})$/;

export function cleanSaved(raw: unknown): SavedPic[] {
  const out: SavedPic[] = [];
  for (const x of Array.isArray((raw as { imgs?: unknown } | null)?.imgs) ? (raw as { imgs: unknown[] }).imgs : []) {
    const y = x as Record<string, unknown> | null;
    if (!y || typeof y.id !== "string" || typeof y.o !== "string" || !UUID.test(y.o) || typeof y.k !== "string" || !KEY.test(y.k)) continue;
    if (typeof y.src !== "string" || y.src.length > 600 || !/^https:\/\//.test(y.src) || out.some(s => s.o === y.o && s.k === y.k)) continue;
    out.push({ id: y.id.slice(0, 24), o: y.o, k: y.k, src: y.src, at: typeof y.at === "number" && isFinite(y.at) ? y.at : 0, ...(typeof y.h === "string" ? { h: y.h.slice(0, 40) } : {}) });
  }
  return out.slice(-MAX_SAVED_PICS);
}
const same = (s: SavedPic, a: { ownerId: string; key: string }) => s.o === a.ownerId && s.k === a.key;
/** With it if it was not there, without it if it was. */
export const toggled = (list: SavedPic[], a: Pick<PostAttach, "ownerId" | "key" | "src" | "ownerHandle">, now = Date.now()): SavedPic[] =>
  list.some(s => same(s, a)) ? list.filter(s => !same(s, a)) : [...list, { id: newId(), o: a.ownerId, k: a.key, src: a.src, at: now, ...(a.ownerHandle ? { h: a.ownerHandle } : {}) }].slice(-MAX_SAVED_PICS);

// ── Mine, shared by everything on the page ──
let list: SavedPic[] | null = null, whose: string | null = null, reading: Promise<SavedPic[] | null> | null = null;
const subs = new Set<() => void>();
const put = (l: SavedPic[] | null) => { list = l; subs.forEach(f => f()); };
async function read(me: string): Promise<SavedPic[] | null> {
  if (bench.offline) return [];
  const { data, error } = await createClient().from("canvases").select("data").eq("user_id", me).eq("type", "mysaved").maybeSingle();
  return error ? null : cleanSaved(data?.data);
}
export function loadSaved(me: string): Promise<SavedPic[] | null> {
  if (whose !== me) { whose = me; list = null; reading = null; }
  return (reading ??= read(me).then(l => { if (whose === me) { if (l) put(l); else reading = null; } return l; }, () => { reading = null; return null; }));
}
/** Null until it is read. `ask` = read it now. */
export function useSaved(me: string | null | undefined, ask: boolean): SavedPic[] | null {
  useEffect(() => { if (me && ask) void loadSaved(me); }, [me, ask]);
  return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => (me && whose === me ? list : null), () => null);
}
export const isSaved = (l: SavedPic[] | null, a: { ownerId: string; key: string }): boolean => !!l?.some(s => same(s, a));

let chain: Promise<unknown> = Promise.resolve();
/** Keeps it or lets it go; what comes back is how it ended up (null = it could not be done). */
export function toggleSaved(me: string, a: Pick<PostAttach, "ownerId" | "key" | "src" | "ownerHandle">): Promise<boolean | null> {
  const run = async () => {
    // As it is in the database now: another tab may have saved something else.
    const now = bench.offline ? list ?? [] : await read(me);
    if (!now) return null;
    const next = toggled(now, a), before = list;
    whose = me; reading = Promise.resolve(next); put(next);
    if (bench.offline) return isSaved(next, a);
    const { error } = await createClient().from("canvases").upsert({ user_id: me, type: "mysaved", name: "mysaved", is_public: false, data: { v: 1, imgs: next }, updated_at: new Date().toISOString() }, { onConflict: "user_id,type" });
    if (error) { put(before ?? now); return null; }
    return isSaved(next, a);
  };
  const p = chain.then(run, run).catch(() => null);
  chain = p;
  return p;
}

/** «Ver»: opens MyBoard on Guardados (SavedHost, wherever the toasts are). */
const EVENT = "ml-open-saved";
export const openSaved = () => { window.dispatchEvent(new Event(EVENT)); };
export const onOpenSaved = (f: () => void) => { window.addEventListener(EVENT, f); return () => window.removeEventListener(EVENT, f); };
