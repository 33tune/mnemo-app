/**
 * Motor de conversión (2026-12-21, docs/monetizacion/CONVERSION_STRATEGY.md). Lógica pura, sin red ni DOM: qué
 * momento de venta/retención le toca a esta persona en esta carga. La usan ConversionHost (navegador) y los tests.
 *
 * Momentos, por prioridad (uno por carga como mucho, nunca con otro diálogo abierto):
 *  1. renewal  — aviso de renovación de la prueba de Pro, a 7 y a 3 días del primer cobro (una vez cada uno).
 *  2. ret      — volvió de un checkout sin pagar: «¿Qué pasó?» de un toque (una vez por checkout, hasta 48 h).
 *  3. trial    — «Tu mes Pro»: checklist de activación durante la prueba (hasta 3 veces, 48 h entre cada una,
 *                solo con pasos sin hacer y faltando más de 7 días).
 *  4. achieve  — momento de logro: alguien le dio favorito o like y todavía no es Premium (una vez por cuenta).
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
/** E1: el paywall Premium compra directo («direct») o lleva a /pro («page», como v4). */
export const BUY_ARMS = [["direct", 50], ["page", 50]] as const;
export type BuyArm = (typeof BUY_ARMS)[number][0];

/* ── La prueba de Pro (Premium → 30 días de Pro) ────────────────────────────────────────────── */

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
 * Una suscripción cancelada (`canceled`) ya no da Pro: no es prueba. `scheduled_cancel` = sigue hasta el final sin cobro.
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

/* ── Pasos de «Tu mes Pro» ──────────────────────────────────────────────────────────────────── */

export type StepKey = "pro" | "music" | "pet" | "box" | "room";
export const STEP_KEYS: readonly StepKey[] = ["pro", "music", "pet", "box", "room"];
export type Steps = Record<StepKey, boolean>;
export interface StepInput {
  player?: { on?: boolean } | null;
  prefs?: { roomPets?: string[]; petsOff?: boolean; look?: { box?: unknown; boxId?: unknown }; plain?: boolean } | null;
  presets: number;
}
export function stepsOf(i: StepInput): Steps {
  const look = i.prefs?.look;
  return {
    pro: true,
    music: i.player?.on === true,
    pet: (i.prefs?.roomPets?.length ?? 0) > 0 && !i.prefs?.petsOff,
    box: !!look && !!(look.box || look.boxId) && !i.prefs?.plain,
    room: i.presets > 0,
  };
}
export const stepsDone = (s: Steps) => STEP_KEYS.filter(k => s[k]).length;

/* ── Memoria (localStorage, por cuenta) ─────────────────────────────────────────────────────── */

export interface ConvMem {
  /** Avisos de renovación ya mostrados, por fin de prueba: { "<endsAt>": ["d7","d3"] }. */
  ren: Record<string, string[]>;
  /** Veces que salió «Tu mes Pro» (marcas de tiempo). */
  trial: number[];
  /** Checkout abierto y todavía sin respuesta: cuándo y qué plan. */
  pend: { at: number; plan: string; from: string } | null;
  /** El momento de logro ya salió (o la cuenta ya es Premium). */
  ach: boolean;
  /** Última vez que se buscó un favorito/like para el momento de logro. */
  achAt: number;
}
export const EMPTY_CONV: ConvMem = { ren: {}, trial: [], pend: null, ach: false, achAt: 0 };

export function readConv(raw: string | null): ConvMem {
  try {
    const o = raw ? JSON.parse(raw) as Partial<ConvMem> : null;
    if (!o || typeof o !== "object") return { ...EMPTY_CONV, ren: {}, trial: [] };
    const ren: Record<string, string[]> = {};
    if (o.ren && typeof o.ren === "object") for (const [k, v] of Object.entries(o.ren).slice(-4)) if (Array.isArray(v)) ren[k] = v.filter(x => typeof x === "string");
    const p = o.pend;
    return {
      ren,
      trial: Array.isArray(o.trial) ? o.trial.filter(n => typeof n === "number").slice(-5) : [],
      pend: p && typeof p === "object" && typeof p.at === "number" ? { at: p.at, plan: String(p.plan ?? ""), from: String(p.from ?? "") } : null,
      ach: o.ach === true,
      achAt: typeof o.achAt === "number" ? o.achAt : 0,
    };
  } catch { return { ...EMPTY_CONV, ren: {}, trial: [] }; }
}

/* ── Qué momento toca ───────────────────────────────────────────────────────────────────────── */

export type Moment =
  | { kind: "renewal"; stage: "d7" | "d3"; trial: TrialInfo }
  | { kind: "ret"; plan: string; from: string }
  | { kind: "trial"; trial: TrialInfo }
  | { kind: "achieve" };

export interface MomentInput {
  now: number;
  mem: ConvMem;
  trial: TrialInfo | null;
  steps: Steps | null;
  premium: boolean;
  pro: boolean;
  /** Hay un favorito/like recibido que contar (lo busca el host solo si achieveCheckDue). */
  gotLove: boolean;
}

export function renewalStage(t: TrialInfo, seen: string[]): "d7" | "d3" | null {
  if (t.canceled) return null;
  if (t.daysLeft <= 3 && !seen.includes("d3")) return "d3";
  if (t.daysLeft <= 7 && t.daysLeft > 3 && !seen.includes("d7")) return "d7";
  return null;
}
export const TRIAL_GAP = 48 * HOUR;
export const TRIAL_CAP = 3;
export function trialDue(t: TrialInfo, steps: Steps, shown: number[], now: number): boolean {
  if (t.daysLeft <= 7 || stepsDone(steps) >= STEP_KEYS.length) return false;
  if (shown.length >= TRIAL_CAP) return false;
  const last = shown.length ? shown[shown.length - 1] : 0;
  return now - last >= TRIAL_GAP;
}
export const RET_MIN = 60_000;
export const RET_MAX = 48 * HOUR;
export function retDue(pend: ConvMem["pend"], owned: boolean, now: number): boolean {
  if (!pend || owned) return false;
  const age = now - pend.at;
  return age >= RET_MIN && age <= RET_MAX;
}
/** ¿Vale la pena consultar si recibió favoritos/likes? Solo sin Premium, una vez por día, hasta que salga. */
export const achieveCheckDue = (mem: ConvMem, premium: boolean, pro: boolean, now: number) =>
  !premium && !pro && !mem.ach && now - mem.achAt >= DAY;

export function decideMoment(i: MomentInput): Moment | null {
  const { now, mem, trial } = i;
  if (trial) {
    const stage = renewalStage(trial, mem.ren[String(trial.endsAt)] ?? []);
    if (stage) return { kind: "renewal", stage, trial };
  }
  if (retDue(mem.pend, i.premium && (mem.pend?.plan !== "pro" || i.pro), now)) return { kind: "ret", plan: mem.pend!.plan, from: mem.pend!.from };
  if (trial && i.steps && trialDue(trial, i.steps, mem.trial, now)) return { kind: "trial", trial };
  if (i.gotLove && !i.premium && !i.pro && !mem.ach) return { kind: "achieve" };
  return null;
}

/** La memoria después de mostrar un momento. */
export function afterShown(mem: ConvMem, m: Moment, now: number): ConvMem {
  switch (m.kind) {
    case "renewal": {
      const k = String(m.trial.endsAt);
      const seen = new Set(mem.ren[k] ?? []);
      seen.add(m.stage); if (m.stage === "d3") seen.add("d7");
      return { ...mem, ren: { ...mem.ren, [k]: [...seen] } };
    }
    case "ret": return { ...mem, pend: null };
    case "trial": return { ...mem, trial: [...mem.trial, now].slice(-5) };
    case "achieve": return { ...mem, ach: true };
  }
}
