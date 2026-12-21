/**
 * Memoria de paywalls (2026-12-17): qué paywalls cerró esta persona y cuándo, para no insistir.
 * Solo en el navegador (localStorage), sin consultas a la base. Lógica pura (`decide*`) + lectura/escritura chica.
 *
 * Reglas:
 *  - Paywall automático (el anuncio que nadie pidió: "ad", pitch, "plans"): sale si nunca se cerró; después de 1 cierre
 *    espera 72 h; después de 2, 7 días; desde el 3.º cierre ya no sale solo (quedan los contextuales y el recordatorio).
 *  - Paywall contextual (lo abre la persona tocando algo pago): siempre sale, porque lo pidió.
 *  - Recordatorio liviano (RecoveryNudge): solo si cerró un paywall contextual hace entre 12 h y 14 días, a lo sumo 1
 *    cada 72 h y 3 en total; se muestra en un momento tranquilo (después de publicar), nunca al entrar.
 *  - Si abrió el checkout, ese cierre no cuenta como rechazo.
 */

export const AUTO_REASONS = ["ad", "plans", "poster", "decorator", "general", "love"] as const;
export type CloseHow = "x" | "later" | "scrim" | "esc" | "buy";

export interface Dismiss { r: string; at: number; auto: boolean }
export interface PaywallMem { d: Dismiss[]; nudges: number[]; nudged: Record<string, number> }

export const EMPTY_MEM: PaywallMem = { d: [], nudges: [], nudged: {} };
// 2026-12-19 (ventas v4): clave nueva = se olvidan los cierres de los paywalls viejos y vuelven a salir a todos.
const KEY = "ml_paywall_mem_v4";
const H = 3_600_000;
export const AUTO_WAIT = [0, 72 * H, 7 * 24 * H] as const;
export const AUTO_CAP = 3;
export const NUDGE_MIN_AGE = 12 * H;
export const NUDGE_MAX_AGE = 14 * 24 * H;
export const NUDGE_GAP = 72 * H;
export const NUDGE_CAP = 3;
export const NUDGE_PER_REASON = 1;

export const isAutoReason = (r: string) => (AUTO_REASONS as readonly string[]).includes(r);

export function readMem(raw: string | null): PaywallMem {
  try {
    const o = raw ? JSON.parse(raw) as Partial<PaywallMem> : null;
    if (!o || typeof o !== "object") return { ...EMPTY_MEM, d: [], nudges: [], nudged: {} };
    const d = Array.isArray(o.d) ? o.d.filter(x => x && typeof x.r === "string" && typeof x.at === "number").slice(-20) : [];
    const nudges = Array.isArray(o.nudges) ? o.nudges.filter(n => typeof n === "number").slice(-10) : [];
    const nudged = o.nudged && typeof o.nudged === "object" ? o.nudged as Record<string, number> : {};
    return { d: d.map(x => ({ r: x.r, at: x.at, auto: !!x.auto })), nudges, nudged };
  } catch {
    return { d: [], nudges: [], nudged: {} };
  }
}

/** ¿Puede salir solo el paywall automático? */
export function decideAuto(m: PaywallMem, now: number): boolean {
  const autos = m.d.filter(x => x.auto);
  if (autos.length >= AUTO_CAP) return false;
  if (!autos.length) return true;
  const last = autos[autos.length - 1].at;
  return now - last >= AUTO_WAIT[autos.length];
}

/** El paywall contextual que conviene recordar ahora, o null. */
export function decideNudge(m: PaywallMem, now: number): string | null {
  if (m.nudges.length >= NUDGE_CAP) return null;
  const lastNudge = m.nudges.length ? m.nudges[m.nudges.length - 1] : 0;
  if (lastNudge && now - lastNudge < NUDGE_GAP) return null;
  for (let i = m.d.length - 1; i >= 0; i--) {
    const x = m.d[i];
    if (x.auto) continue;
    const age = now - x.at;
    if (age < NUDGE_MIN_AGE) return null;          // lo cerró hace poco: todavía no
    if (age > NUDGE_MAX_AGE) return null;          // ya pasó mucho
    if ((m.nudged[x.r] ?? 0) >= NUDGE_PER_REASON) continue;
    return x.r;
  }
  return null;
}

export function withDismiss(m: PaywallMem, r: string, now: number): PaywallMem {
  return { ...m, d: [...m.d, { r, at: now, auto: isAutoReason(r) }].slice(-20) };
}
export function withNudge(m: PaywallMem, r: string, now: number): PaywallMem {
  return { ...m, nudges: [...m.nudges, now].slice(-10), nudged: { ...m.nudged, [r]: (m.nudged[r] ?? 0) + 1 } };
}

/* ── navegador ── */
function load(): PaywallMem {
  try { return readMem(localStorage.getItem(KEY)); } catch { return { d: [], nudges: [], nudged: {} }; }
}
function save(m: PaywallMem) {
  try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* sin storage: sin memoria */ }
}
export const autoPaywallAllowed = () => decideAuto(load(), Date.now());
export const nudgeDue = () => decideNudge(load(), Date.now());
export function rememberDismiss(r: string, how: CloseHow) {
  if (how === "buy") return;
  save(withDismiss(load(), r, Date.now()));
}
export const rememberNudge = (r: string) => save(withNudge(load(), r, Date.now()));
