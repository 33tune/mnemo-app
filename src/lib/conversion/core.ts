/**
 * Motor de conversión (2026-12-21; recortado el mismo día a pedido del usuario). Lógica pura, sin red ni DOM: la usan
 * PaymentNotice / SaleWindow / ProPricing (navegador) y los tests.
 *
 * Lo que hace el motor:
 *  - E1 «buy1»: comprar Premium directo desde el paywall vs ir a /pro (referencia). Se mide en compras e ingresos
 *    (checkout_done lleva la variante), no en aperturas de checkout.
 *  - Pago pendiente: abrió el checkout y volvió sin pagar → una vez, un aviso chico para retomarlo (y en /pro, un
 *    cartel con «Retomar el pago»). Nada de encuestas.
 *  - Cobro fallido de Pro (past_due / unpaid): aviso chico para actualizar la tarjeta antes de perderlo.
 *  - Errores del checkout explicados (ya es Premium, sin sesión, la red…) en vez de «no se pudo».
 *  - La prueba de Pro detectada bien, para que /pro diga la verdad (hasta cuándo, qué se cobra, qué pasa si cancela).
 * Lo que queda afuera a propósito: ver «No reintroducir» en CLAUDE.md.
 */

export const DAY = 86_400_000;
const HOUR = 3_600_000;

/* ── Variantes A/B (fijas por cuenta) ───────────────────────────────────────────────────────── */

/** 0–99, estable para la misma semilla (FNV-1a). */
export function hashPct(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0) % 100;
}
/** La variante de un experimento para una cuenta: `arms` = [nombre, %] que suman 100. */
export function variantOf<T extends string>(uid: string, exp: string, arms: readonly (readonly [T, number])[]): T {
  const p = hashPct(`${exp}:${uid}`);
  let acc = 0;
  for (const [name, pct] of arms) { acc += pct; if (p < acc) return name; }
  return arms[arms.length - 1][0];
}
/** E1: «page» = el botón lleva a /pro (la referencia, v4); «direct» = abre el checkout de Premium desde el paywall. */
export const BUY_ARMS = [["page", 50], ["direct", 50]] as const;
export type BuyArm = (typeof BUY_ARMS)[number][0];

/* ── Suscripciones: prueba y cobro fallido ──────────────────────────────────────────────────── */

export interface SubLite {
  provider: "creem" | "paddle";
  status: string;
  /** Creem: la suscripción nació como prueba (queda en true para siempre). */
  trial?: boolean;
  period_end: string | null;
  /** Creem: inicio del período actual (en la prueba = el día de la compra). */
  period_start?: string | null;
  /** Paddle: cancelada a fin de período. */
  cancel_at?: string | null;
}
export interface TrialInfo { provider: "creem" | "paddle"; endsAt: number; daysLeft: number; canceled: boolean }

/**
 * ¿Está en la prueba gratis de Pro? Paddle lo dice (`trialing`). Creem no distingue el estado durante la prueba (dice
 * `active` y `trial` queda en true para siempre), pero la prueba es el primer período: empieza el día en que empezó el
 * Pro (`proSince`, ±2 días). Después del primer cobro el período empieza más tarde.
 */
export function trialFrom(subs: SubLite[], proSince: string | null, now: number): TrialInfo | null {
  for (const s of subs) {
    const end = s.period_end ? Date.parse(s.period_end) : NaN;
    if (!Number.isFinite(end) || end <= now) continue;
    let ok = false, canceled = false;
    if (s.provider === "paddle") { ok = s.status === "trialing"; canceled = !!s.cancel_at; }
    else {
      const since = proSince ? Date.parse(proSince) : NaN;
      const start = s.period_start ? Date.parse(s.period_start) : NaN;
      ok = !!s.trial && ["active", "trialing", "scheduled_cancel"].includes(s.status) && Number.isFinite(since) && Number.isFinite(start)
        && Math.abs(start - since) < 2 * DAY && now - start < 32 * DAY;
      canceled = s.status === "scheduled_cancel";
    }
    if (ok) return { provider: s.provider, endsAt: end, daysLeft: Math.max(0, Math.ceil((end - now) / DAY)), canceled };
  }
  return null;
}

/** Un cobro de Pro que no pasó y todavía se puede arreglar (Creem: past_due / unpaid; Paddle: past_due). */
export const pastDue = (subs: SubLite[]) => subs.some(s => s.status === "past_due" || (s.provider === "creem" && s.status === "unpaid"));

/* ── Memoria (localStorage, por cuenta) ─────────────────────────────────────────────────────── */

export interface Pending { at: number; plan: string; from: string }
export interface ConvMem {
  /** Checkout abierto y todavía sin compra: cuándo y qué plan. */
  pend: Pending | null;
  /** El aviso del editor ya salió para este pendiente (su `at`). */
  pendShown: number;
  /** Última vez que salió el aviso de cobro fallido. */
  dueAt: number;
}
export const emptyConv = (): ConvMem => ({ pend: null, pendShown: 0, dueAt: 0 });

export function readConv(raw: string | null): ConvMem {
  try {
    const o = raw ? JSON.parse(raw) as Partial<ConvMem> : null;
    if (!o || typeof o !== "object") return emptyConv();
    const p = o.pend;
    return {
      pend: p && typeof p === "object" && typeof p.at === "number" ? { at: p.at, plan: String(p.plan ?? ""), from: String(p.from ?? "").slice(0, 32) } : null,
      pendShown: typeof o.pendShown === "number" ? o.pendShown : 0,
      dueAt: typeof o.dueAt === "number" ? o.dueAt : 0,
    };
  } catch { return emptyConv(); }
}

/* ── Pago pendiente ─────────────────────────────────────────────────────────────────────────── */

/** Un pendiente sirve 48 h; después es otra visita, no una compra que quedó a medias. */
export const PEND_MAX = 48 * HOUR;
/** En el editor, no antes de 1 min (volver con «atrás» del navegador no es abandonar). */
export const PEND_MIN_EDITOR = 60_000;

/** ¿Ya tiene lo que fue a comprar? (Premium, o Pro si fue por Pro.) */
export const pendingOwned = (p: Pending, s: { premium: boolean; pro: boolean }) => (p.plan === "pro" ? s.pro : s.premium || s.pro);

/** El pendiente vigente, o null (venció o ya lo tiene). */
export function livePending(m: ConvMem, s: { premium: boolean; pro: boolean }, now: number): Pending | null {
  const p = m.pend;
  if (!p || now - p.at > PEND_MAX || now < p.at || pendingOwned(p, s)) return null;
  return p;
}

/* ── Qué aviso toca en el editor (uno por carga como mucho, chico y sin bloquear) ───────────── */

export type Notice = { kind: "pastDue" } | { kind: "resume"; pend: Pending };
export const DUE_GAP = 3 * DAY;

export function decideNotice(i: { now: number; mem: ConvMem; premium: boolean; pro: boolean; pastDue: boolean }): Notice | null {
  if (i.pastDue && i.now - i.mem.dueAt >= DUE_GAP) return { kind: "pastDue" };
  const p = livePending(i.mem, i, i.now);
  if (p && i.mem.pendShown !== p.at && i.now - p.at >= PEND_MIN_EDITOR) return { kind: "resume", pend: p };
  return null;
}

export function afterNotice(m: ConvMem, n: Notice, now: number): ConvMem {
  return n.kind === "pastDue" ? { ...m, dueAt: now } : { ...m, pendShown: n.pend.at };
}

/* ── Errores del checkout, en palabras ──────────────────────────────────────────────────────── */

export type CheckoutFix = "login" | "owned" | "reload" | "retry";
/** Qué decir y qué hacer con cada error de /api/creem/checkout. */
export function checkoutError(code: string, lang: "es" | "en"): { text: string; fix: CheckoutFix } {
  const es = lang === "es";
  switch (code) {
    case "login": return { fix: "login", text: es ? "Tu sesión se cerró. Entra de nuevo para pagar." : "You're signed out. Log in again to pay." };
    case "already_premium": return { fix: "owned", text: es ? "Ya eres Premium: no hace falta pagar de nuevo." : "You're already Premium: no need to pay again." };
    case "already_pro": return { fix: "owned", text: es ? "Ya tienes Pro." : "You already have Pro." };
    case "paddle_pro": return { fix: "owned", text: es ? "Tu Pro anterior sigue activo: puedes pasarte cuando termine." : "Your previous Pro is still active: you can switch when it ends." };
    case "needs_premium": return { fix: "reload", text: es ? "Pro se suma a Premium: primero Premium." : "Pro builds on Premium: get Premium first." };
    case "not_allowed": return { fix: "reload", text: es ? "Los pagos no están disponibles para esta cuenta todavía." : "Payments aren't available for this account yet." };
    case "network": return { fix: "retry", text: es ? "Sin conexión. Revisa tu internet y prueba de nuevo." : "No connection. Check your internet and try again." };
    default: return { fix: "retry", text: es ? "El pago no abrió esta vez. Prueba de nuevo en un momento." : "The checkout didn't open this time. Try again in a moment." };
  }
}
