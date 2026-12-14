/**
 * Copias que no están (2026-12-14, egress de Supabase): ~143 mil pedidos por día eran copias s240 que no existen
 * (400 sin caché de Cloudflare, cada uno una consulta a storage.objects) y después la original igual. Cuando una copia
 * falla en este navegador se anota acá (1 día; un fallo pasajero, p. ej. un 544, no la deja más tiempo con la original) y mientras tanto se pide directo la original: la misma imagen que ya
 * mostraba ThumbFallback, sin el pedido fallido. Solo nombres de archivo del bucket; nada personal.
 */
const KEY = "ml_thumb_missing_v1";
export const MISSING_TTL_MS = 1 * 24 * 3600 * 1000;
export const MISSING_MAX = 3000;

type Store = Record<string, number>; // variant bucket name → until (ms)

let mem: Store | null = null;

/** Drop expired entries and keep the newest `max` (pure, for tests). */
export function pruneMissing(s: Store, now: number, max = MISSING_MAX): Store {
  const live = Object.entries(s).filter(([, until]) => typeof until === "number" && until > now);
  live.sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(live.slice(0, max));
}

function load(): Store {
  if (mem) return mem;
  mem = {};
  if (typeof window === "undefined") return mem;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) mem = pruneMissing(JSON.parse(raw) as Store, Date.now());
  } catch { mem = {}; }
  return mem;
}

/** True when this browser saw that stored copy fail recently. Always false on the server. */
export function isMissing(variant: string): boolean {
  if (typeof window === "undefined") return false;
  const until = load()[variant];
  return typeof until === "number" && until > Date.now();
}

/** Remember that a stored copy is not there (for MISSING_TTL_MS, 1 day). */
export function markMissing(variant: string): void {
  if (typeof window === "undefined" || !variant) return;
  const s = load();
  s[variant] = Date.now() + MISSING_TTL_MS;
  mem = Object.keys(s).length > MISSING_MAX ? pruneMissing(s, Date.now()) : s;
  try { window.localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* full / private mode: memory only */ }
}

const REPAIR_KEY = "ml_thumb_repair_v1";
const REPAIR_TTL_MS = 30 * 24 * 3600 * 1000;

/** True the first time (per 30 days, per browser) a picture's copies may be asked for again. A copy can be missing
 * on purpose (not lighter than the original): this keeps that case from costing a server render every visit. */
export function claimRepair(original: string): boolean {
  if (typeof window === "undefined" || !original) return false;
  try {
    const now = Date.now();
    const s = pruneMissing(JSON.parse(window.localStorage.getItem(REPAIR_KEY) || "{}") as Store, now, 500);
    if (s[original] > now) return false;
    s[original] = now + REPAIR_TTL_MS;
    window.localStorage.setItem(REPAIR_KEY, JSON.stringify(s));
    return true;
  } catch { return false; }
}
