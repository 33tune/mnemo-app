"use client";
/**
 * Los muros abiertos en Social (2026-12-28), like a browser's tabs: Feed · Explorar · Mi muro, and one for each wall I went into.
 * They live as long as the page. `active` = the wall on screen (MINE = mine); null = Feed or Explorar, whichever it was.
 */
import { useSyncExternalStore } from "react";

export interface WallTab { id: string; handle: string; photo?: string | null }
export interface SocialTabs { tabs: WallTab[]; active: string | null }
export const MINE = "me";
/** Past this, the one opened longest ago goes. */
export const MAX_TABS = 6;

export function withTab(s: SocialTabs, t: WallTab): SocialTabs {
  const there = s.tabs.some(x => x.id === t.id);
  return { tabs: there ? s.tabs.map(x => (x.id === t.id ? { ...x, ...t, photo: t.photo ?? x.photo } : x)) : [...s.tabs, t].slice(-MAX_TABS), active: t.id };
}
/** Closing the one on screen shows the one next to it, or what was there before the walls. */
export function withoutTab(s: SocialTabs, id: string): SocialTabs {
  const i = s.tabs.findIndex(t => t.id === id), tabs = s.tabs.filter(t => t.id !== id);
  return { tabs, active: s.active === id ? (tabs[Math.min(i, tabs.length - 1)]?.id ?? null) : s.active };
}

let now: SocialTabs = { tabs: [], active: null };
const EMPTY = now;
const subs = new Set<() => void>(), hosts = new Set<() => void>();
const put = (s: SocialTabs) => { now = s; subs.forEach(f => f()); };
export const useSocialTabs = (): SocialTabs => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => now, () => EMPTY);
/** Back to Feed / Explorar (null), or to a wall that is already open. */
export const showWall = (id: string | null) => { if (now.active !== id) put({ ...now, active: id }); };
export const closeWallTab = (id: string) => put(withoutTab(now, id));
/** Goes into a wall in big, from anywhere: Social opens if it was closed. */
export const openWallTab = (t: WallTab) => { put(withTab(now, t)); hosts.forEach(f => f()); };
export const openMyWall = () => { put({ ...now, active: MINE }); hosts.forEach(f => f()); };
/** Whoever shows Social on this page. */
export const onOpenWall = (f: () => void) => { hosts.add(f); return () => { hosts.delete(f); }; };
/** Is there somewhere to open it here? */
export const canOpenWall = () => hosts.size > 0;
