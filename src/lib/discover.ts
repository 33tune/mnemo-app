/**
 * MyLand OS (Etapa 4a) — Descubrir: the strip of community cards at the top of the Feed (a column beside it on a
 * computer). The cards come from the same place as Explorar › Para ti (/api/explore), and are kept for this tab of
 * the browser for 10 minutes (sessionStorage), so opening the Feed again does not ask Vercel again.
 */
export const DISCOVER_KEY = "ml_discover";
export const DISCOVER_TTL = 10 * 60_000;
/** Cards asked for: a phone shows a strip of them, a computer a column. */
export const DISCOVER_LIMIT = 12;

export interface DiscoverCache<T> { at: number; seed: string; items: T[] }

/** Still good to show (younger than the TTL and with cards). */
export function discoverFresh<T>(c: DiscoverCache<T> | null | undefined, now = Date.now()): c is DiscoverCache<T> {
  return !!c && Array.isArray(c.items) && c.items.length > 0 && typeof c.at === "number" && now - c.at >= 0 && now - c.at < DISCOVER_TTL;
}

export function discoverUrl(seed: string, limit = DISCOVER_LIMIT): string {
  return `/api/explore?tab=para&offset=0&limit=${limit}&seed=${encodeURIComponent(seed)}`;
}

export function readDiscover<T>(): DiscoverCache<T> | null {
  try {
    const raw = sessionStorage.getItem(DISCOVER_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as DiscoverCache<T>;
    return discoverFresh(c) ? c : null;
  } catch { return null; }
}

export function writeDiscover<T>(c: DiscoverCache<T>): void {
  try { sessionStorage.setItem(DISCOVER_KEY, JSON.stringify(c)); } catch { /* full / private mode */ }
}

/** Favorites toggled elsewhere (Explorar, a profile) show in the cached cards too. */
export function patchDiscoverFavorite<T extends { userId: string; favorite: boolean }>(items: T[], userId: string, favorite: boolean): T[] {
  return items.map(x => (x.userId === userId ? { ...x, favorite } : x));
}
